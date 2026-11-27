"""
Strict MongoDB Atlas connection manager (no local JSON fallback).
"""
from typing import Optional

import certifi
from django.conf import settings
from pymongo import MongoClient


class MongoManager:
    def __init__(self):
        self._client: Optional[MongoClient] = None
        self._db = None
        self.is_atlas = False

    def get_db(self):
        if self._db is not None:
            return self._db

        uri = getattr(settings, 'MONGODB_URI', '').strip()
        db_name = getattr(settings, 'MONGODB_DB_NAME', 'ner_dementia_care')

        if not uri:
            raise RuntimeError('MONGODB_URI is not configured in backend/.env. Local fallback is disabled.')

        self._client = MongoClient(
            uri,
            tlsCAFile=certifi.where(),
            serverSelectionTimeoutMS=8000,
        )
        self._client.admin.command('ping')
        self._db = self._client[db_name]
        self.is_atlas = True
        return self._db


mongo_manager = MongoManager()


def get_collection(name: str):
    return mongo_manager.get_db()[name]
