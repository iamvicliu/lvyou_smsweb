import datetime as dt
import json
import unittest
from unittest.mock import patch

import httpx
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from backend.db import Base, Device, Setting, SmsJob
from backend import keepalive as k


class KeepaliveTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine('sqlite:///:memory:')
        Base.metadata.create_all(self.engine)
        self.db = sessionmaker(bind=self.engine)()
        self.db.add(Device(id=1, ip='192.168.1.10', devId='test', alias='板子', sort_order=1))
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def config(self, **changes):
        config = dict(enabled=True, last_use='2026-01-31', months=5, days=15,
                      recipient='12345678901', identity='fingerprint', observed_since=1)
        config.update(changes)
        self.db.add(Setting(key=k.key(1, 1), value=json.dumps(config)))
        self.db.commit()

    def test_month_end(self):
        self.assertEqual(k.due_date(dt.date(2026, 1, 31), 1, 15), dt.date(2026, 3, 15))

    def test_sends_only_once_even_on_repeated_runs(self):
        self.config()
        with patch.object(k, 'slot_identity', return_value='fingerprint'), patch.object(k, 'smssenddirect', return_value={'ok': True, 'tid': 't1'}) as send:
            k.process_due(self.db, dt.date(2026, 7, 15))
            k.process_due(self.db, dt.date(2026, 7, 15))
        self.assertEqual(send.call_count, 1)

    def test_changed_sim_never_sends(self):
        self.config()
        with patch.object(k, 'slot_identity', return_value='different'), patch.object(k, 'smssenddirect') as send, patch.object(k, 'report_blocked') as blocked:
            k.process_due(self.db, dt.date(2026, 7, 15))
        send.assert_not_called()
        blocked.assert_called_once()

    def test_queued_is_not_success_but_sent_resets_date(self):
        self.config()
        job = SmsJob(device_id=1, slot=1, tid='t1', status='queued', created=1784073600)
        self.db.add(job); self.db.commit()
        cfg = k.read_config(self.db, 1, 1)
        self.assertEqual(k.latest_use(self.db, 1, 1, cfg), dt.date(2026, 1, 31))
        job.status = 'sent'; self.db.commit()
        self.assertGreater(k.latest_use(self.db, 1, 1, cfg), dt.date(2026, 1, 31))

    def test_disabled_never_sends(self):
        self.config(enabled=False)
        with patch.object(k, 'smssenddirect') as send:
            k.process_due(self.db, dt.date(2027, 1, 1))
        send.assert_not_called()

    def test_offline_board_returns_specific_error_without_enabling(self):
        payload = k.ConfigIn(enabled=True, last_use=dt.date(2026, 1, 31), recipient='12345678901')
        with patch.object(k, 'slot_identity', side_effect=httpx.ConnectError('offline')):
            with self.assertRaises(HTTPException) as caught:
                k.save_keepalive(1, 1, payload, self.db)
        self.assertIn('无法连接板子', caught.exception.detail)
        self.assertFalse(k.read_config(self.db, 1, 1).get('enabled', False))


if __name__ == '__main__':
    unittest.main()
