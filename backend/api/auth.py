"""
Robust JWT Authentication & Caregiver Authorization helpers.
"""
from datetime import datetime, timedelta, timezone
from functools import wraps
from typing import Any, Dict, Optional

import jwt
from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from rest_framework import status
from rest_framework.response import Response

from .db import get_collection


def hash_password(raw_password: str) -> str:
    return make_password(raw_password)


def verify_password(raw_password: str, hashed_password: str) -> bool:
    return check_password(raw_password, hashed_password)


def create_tokens(user_id: str, email: str, name: str) -> Dict[str, str]:
    now = datetime.now(timezone.utc)
    access_payload = {
        'sub': user_id,
        'email': email,
        'name': name,
        'type': 'access',
        'iat': now,
        'exp': now + timedelta(minutes=settings.JWT_ACCESS_EXP_MINUTES),
    }
    refresh_payload = {
        'sub': user_id,
        'email': email,
        'type': 'refresh',
        'iat': now,
        'exp': now + timedelta(days=settings.JWT_REFRESH_EXP_DAYS),
    }
    access_token = jwt.encode(access_payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    refresh_token = jwt.encode(refresh_payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    return {
        'access': access_token,
        'refresh': refresh_token,
    }


def decode_token(token: str, expected_type: str = 'access') -> Optional[Dict[str, Any]]:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        if payload.get('type') != expected_type:
            return None
        return payload
    except jwt.PyJWTError:
        return None


def require_auth(view_func):
    """Decorator for DRF APIViews/functions enforcing Bearer JWT authentication."""

    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return Response(
                {'error': 'Authentication credentials were not provided.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        token = auth_header.split(' ', 1)[1].strip()
        payload = decode_token(token, expected_type='access')
        if not payload:
            return Response(
                {'error': 'Invalid or expired access token.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        users_col = get_collection('users')
        user = users_col.find_one({'id': payload['sub']})
        if not user:
            return Response(
                {'error': 'User account no longer exists.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        request.auth_user = user
        return view_func(request, *args, **kwargs)

    return wrapper
