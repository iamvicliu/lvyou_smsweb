import unittest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from backend.db import Base, Contact, ContactPhone
from backend.routes.contacts import ContactIn, ContactPhoneIn, _clean, normalize_phone


class ContactCountryTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine('sqlite:///:memory:')
        Base.metadata.create_all(self.engine)
        self.db = sessionmaker(bind=self.engine)()

    def tearDown(self):
        self.db.close(); self.engine.dispose()

    def test_explicit_country_codes_are_preserved(self):
        self.assertEqual(normalize_phone('+86 138 0000 0001'), '+8613800000001')
        self.assertEqual(normalize_phone('0044 7800 000001'), '+447800000001')
        self.assertEqual(normalize_phone('13800000001'), '13800000001')

    def test_same_number_in_multiple_forms_is_duplicate(self):
        payload = ContactIn(name='test', phones=[ContactPhoneIn(phone='+8613800000001'), ContactPhoneIn(phone='13800000001')])
        with self.assertRaises(HTTPException): _clean(self.db, payload)

    def test_existing_domestic_contact_conflicts_with_country_code(self):
        self.db.add(Contact(id=1, name='existing'))
        self.db.add(ContactPhone(contact_id=1, phone='13800000001'))
        self.db.commit()
        payload = ContactIn(name='other', phones=[ContactPhoneIn(phone='+8613800000001')])
        with self.assertRaises(HTTPException) as caught: _clean(self.db, payload)
        self.assertEqual(caught.exception.status_code, 409)

    def test_edit_existing_contact_keeps_country_code(self):
        self.db.add(Contact(id=1, name='existing'))
        self.db.add(ContactPhone(contact_id=1, phone='13800000001'))
        self.db.commit()
        payload = ContactIn(name='existing', phones=[ContactPhoneIn(phone='+8613800000001')])
        self.assertEqual(_clean(self.db, payload, cid=1)[2][0][0], '+8613800000001')


if __name__ == '__main__': unittest.main()
