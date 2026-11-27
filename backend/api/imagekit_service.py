"""
ImageKit.io REST Upload integration for family member & memory book photos.
Uses IMAGEKIT_PRIVATE_KEY via HTTP Basic Auth (no extra SDK dependency required).
"""
import base64
import json
import urllib.error
import urllib.parse
import urllib.request
from typing import Dict

from django.conf import settings


def upload_image_to_imagekit(file_data_b64: str, file_name: str, folder: str = '/aitacare_ner/family') -> Dict[str, str]:
    """
    Uploads a base64 data URI (or raw base64) image to ImageKit.io and returns
    {'url': ..., 'fileId': ..., 'provider': 'imagekit'}.
    """
    private_key = getattr(settings, 'IMAGEKIT_PRIVATE_KEY', '').strip()
    if not private_key:
        raise ValueError('IMAGEKIT_PRIVATE_KEY is not configured in backend/.env')

    auth_token = base64.b64encode(f'{private_key}:'.encode('utf-8')).decode('utf-8')
    payload = urllib.parse.urlencode({
        'file': file_data_b64,
        'fileName': file_name,
        'folder': folder,
        'useUniqueFileName': 'true',
    }).encode('utf-8')

    req = urllib.request.Request(
        'https://upload.imagekit.io/api/v1/files/upload',
        data=payload,
        method='POST',
        headers={
            'Authorization': f'Basic {auth_token}',
            'Content-Type': 'application/x-www-form-urlencoded',
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            result = json.loads(resp.read().decode('utf-8'))
            return {
                'url': result['url'],
                'fileId': result.get('fileId', ''),
                'provider': 'imagekit',
            }
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode('utf-8', errors='ignore')
        raise RuntimeError(f'ImageKit upload failed ({exc.code}): {err_body}') from exc
