"""Opt-in SIM keepalive schedules; claim each cycle before any chargeable action."""
from __future__ import annotations

import asyncio
import calendar
import datetime as dt
import hashlib
import json
import logging
import time
from typing import Optional
from zoneinfo import ZoneInfo

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.db import Device, Setting, SmsJob, SessionLocal, get_db, ordered_devices
from backend.device_client import ensure_device_token
from backend.routes.devices import DirectSmsReq, smssenddirect

log = logging.getLogger('board-manager')
router = APIRouter()
TZ = ZoneInfo('Asia/Shanghai')
CONTENT = 'Keep active'


def key(device_id: int, slot: int) -> str:
    return f'keepalive:{device_id}:{slot}'


def read_config(db, device_id, slot):
    row = db.get(Setting, key(device_id, slot))
    return json.loads(row.value) if row and row.value else {}


def due_date(start: dt.date, months: int, days: int) -> dt.date:
    month = start.month - 1 + months
    year, month = start.year + month // 12, month % 12 + 1
    return dt.date(year, month, min(start.day, calendar.monthrange(year, month)[1])) + dt.timedelta(days=days)


def slot_identity(db, device, slot):
    token = ensure_device_token(db, device)
    with httpx.Client(timeout=8, trust_env=False) as client:
        resp = client.get(f'http://{device.ip}/ctrl', params={'token': token, 'cmd': 'stat'})
        resp.raise_for_status()
        data = resp.json()
    info = data.get('slotInfo') or {}
    identity = str(info.get(f'sim{slot}_iccId') or '').strip()
    if data.get('code') != 0:
        raise ValueError('板子没有返回有效状态')
    state = str(info.get(f'slot{slot}_sta') or '')
    if state != 'OK':
        raise ValueError('卡槽尚未就绪，请检查插卡和网络状态')
    if not identity:
        raise ValueError('板子未返回 SIM 卡身份，无法绑定卡片')
    return hashlib.sha256(identity.encode()).hexdigest()


def latest_use(db, device_id, slot, config):
    last = dt.date.fromisoformat(config['last_use'])
    since = int(config.get('observed_since') or 0)
    jobs = db.query(SmsJob).filter(SmsJob.device_id == device_id, SmsJob.slot == slot,
        SmsJob.created >= since, SmsJob.status.in_(['sent', 'delivered'])).all()
    for job in jobs:
        date = dt.datetime.fromtimestamp(job.created, TZ).date()
        last = max(last, date)
    return last


def claim_key(device_id, slot, identity, start):
    digest = hashlib.sha256(f'{device_id}:{slot}:{identity}:{start}'.encode()).hexdigest()[:40]
    return f'keepalive-run:{digest}'


def report_blocked(db, device, slot, reason, today):
    """Notify at most once per day while still allowing a later retry."""
    alert_key = f'keepalive-alert:{device.id}:{slot}:{today.isoformat()}'
    result = db.execute(text('INSERT OR IGNORE INTO settings (key, value) VALUES (:key, :value)'),
                        {'key': alert_key, 'value': reason})
    db.commit()
    if result.rowcount:
        from backend.messages import send_bark
        send_bark('保号短信未发送', f'{device.alias or device.devId} 卡{slot}：{reason}', db=db)


def describe(db, device, slot):
    cfg = read_config(db, device.id, slot)
    result = {'device_id': device.id, 'device': device.alias or device.devId or device.ip,
              'slot': slot, 'number': getattr(device, f'sim{slot}number') or '', 'config': cfg}
    # Do not expose the SIM fingerprint to the browser.
    result['config'] = {k: v for k, v in cfg.items() if k != 'identity'}
    if cfg.get('last_use'):
        last = latest_use(db, device.id, slot, cfg)
        due = due_date(last, cfg.get('months', 5), cfg.get('days', 15))
        run = db.get(Setting, claim_key(device.id, slot, cfg.get('identity', ''), last.isoformat()))
        if run is None:
            latest = db.get(Setting, f'keepalive-last:{device.id}:{slot}')
            run = db.get(Setting, latest.value) if latest and latest.value else None
        attempt = json.loads(run.value) if run and run.value else None
        if attempt and attempt.get('tid'):
            job = db.query(SmsJob).filter(SmsJob.tid == attempt['tid']).first()
            if job:
                attempt['status'] = job.status
                attempt['note'] = {'queued': '等待板子发送结果；请勿重复发送', 'sent': '短信已发出',
                                   'delivered': '短信已送达', 'failed': '短信发送失败，请检查短信记录'}.get(job.status, attempt['note'])
        alert = db.get(Setting, f'keepalive-alert:{device.id}:{slot}:{dt.datetime.now(TZ).date().isoformat()}')
        result.update(last_use=last.isoformat(), due=due.isoformat(), attempt=attempt,
                      blocked=alert.value if alert and cfg.get('enabled') and due <= dt.datetime.now(TZ).date() else '')
    return result


class ConfigIn(BaseModel):
    enabled: bool = False
    last_use: Optional[dt.date] = None
    months: int = Field(default=5, ge=0, le=24)
    days: int = Field(default=15, ge=0, le=365)
    recipient: str = Field(default='', max_length=32)


@router.get('/api/keepalive')
def list_keepalive(db: Session = Depends(get_db)):
    return {'items': [describe(db, d, slot) for d in ordered_devices(db) for slot in (1, 2)]}


@router.put('/api/keepalive/{device_id}/{slot}')
def save_keepalive(device_id: int, slot: int, payload: ConfigIn, db: Session = Depends(get_db)):
    if slot not in (1, 2):
        raise HTTPException(400, '卡槽无效')
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(404, '设备不存在')
    if (payload.enabled and payload.last_use is None) or (payload.last_use and payload.last_use > dt.datetime.now(TZ).date()) or payload.months + payload.days == 0:
        raise HTTPException(400, '日期或周期无效')
    old = read_config(db, device_id, slot)
    identity = old.get('identity', '')
    if payload.enabled:
        try:
            DirectSmsReq(deviceId=device_id, slot=slot, phone=payload.recipient, content=CONTENT)
        except Exception as exc:
            raise HTTPException(400, '收件号码格式不正确，请检查后重试') from exc
        try:
            identity = slot_identity(db, device, slot)
        except (httpx.ConnectError, httpx.ConnectTimeout, httpx.ReadTimeout) as exc:
            raise HTTPException(400, '无法连接板子，请确认板子在线后重试') from exc
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc
        except Exception as exc:
            log.warning('keepalive SIM verification failed device=%s slot=%s error=%s', device_id, slot, type(exc).__name__)
            raise HTTPException(400, '无法核验卡槽，请检查板子连接后重试') from exc
    observed_since = old.get('observed_since', 0) if identity == old.get('identity') else int(time.time())
    if not observed_since:
        observed_since = int(time.time())
    cfg = {'enabled': payload.enabled, 'last_use': payload.last_use.isoformat() if payload.last_use else '', 'months': payload.months,
           'days': payload.days, 'recipient': payload.recipient.strip(), 'identity': identity,
           'observed_since': observed_since}
    row = db.get(Setting, key(device_id, slot))
    if not row:
        row = Setting(key=key(device_id, slot)); db.add(row)
    row.value = json.dumps(cfg, ensure_ascii=False)
    db.commit()
    return describe(db, device, slot)


def process_due(db, today: Optional[dt.date] = None):
    today = today or dt.datetime.now(TZ).date()
    for device in ordered_devices(db):
        for slot in (1, 2):
            cfg = read_config(db, device.id, slot)
            if not cfg.get('enabled') or not cfg.get('last_use') or not cfg.get('identity'):
                continue
            last = latest_use(db, device.id, slot, cfg)
            if today < due_date(last, cfg['months'], cfg['days']):
                continue
            runkey = claim_key(device.id, slot, cfg['identity'], last.isoformat())
            if db.get(Setting, runkey):
                continue
            try:
                if slot_identity(db, device, slot) != cfg['identity']:
                    log.warning('keepalive SIM changed device=%s slot=%s', device.id, slot)
                    report_blocked(db, device, slot, 'SIM 卡已变化，请重新确认保号设置', today)
                    continue
            except Exception:
                log.warning('keepalive SIM check failed device=%s slot=%s', device.id, slot)
                report_blocked(db, device, slot, '板子离线或卡槽未就绪，恢复后会再检查', today)
                continue
            initial = json.dumps({'status': 'pending', 'note': '已安排发送；若状态长期未更新，请检查短信记录', 'at': int(time.time())}, ensure_ascii=False)
            result = db.execute(text('INSERT OR IGNORE INTO settings (key, value) VALUES (:key, :value)'), {'key': runkey, 'value': initial})
            db.commit()
            if result.rowcount != 1:
                continue
            latest = db.get(Setting, f'keepalive-last:{device.id}:{slot}')
            if latest is None:
                latest = Setting(key=f'keepalive-last:{device.id}:{slot}'); db.add(latest)
            latest.value = runkey
            db.commit()
            try:
                request = DirectSmsReq(deviceId=device.id, slot=slot, phone=cfg['recipient'], content=CONTENT)
                sent = smssenddirect(request, db)
                status = 'queued' if sent.get('ok') else 'failed'
                note = '已交给板子，等待发送结果' if status == 'queued' else '发送失败，请检查短信记录'
                attempt = {'status': status, 'note': note, 'tid': sent.get('tid', ''), 'at': int(time.time())}
            except Exception:
                log.exception('keepalive send failed device=%s slot=%s', device.id, slot)
                attempt = {'status': 'unknown', 'note': '发送结果未知，请先检查短信记录，系统不会重复发送', 'at': int(time.time())}
            row = db.get(Setting, runkey); row.value = json.dumps(attempt, ensure_ascii=False); db.commit()
            if attempt['status'] in ('failed', 'unknown'):
                from backend.messages import send_bark
                send_bark('保号短信需处理', f'{device.alias or device.devId} 卡{slot}：{attempt["note"]}', db=db)


async def keepalive_loop():
    log.info('keepalive scheduler started; checks run hourly')
    while True:
        try:
            def run():
                db = SessionLocal()
                try: process_due(db)
                finally: db.close()
            await asyncio.to_thread(run)
            log.info('keepalive scheduler check complete')
        except Exception:
            log.exception('keepalive scheduler failed')
        await asyncio.sleep(3600)
