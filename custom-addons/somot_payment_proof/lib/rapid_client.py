"""Odoo client for private local RapidOCR service (no cloud connection)."""
import base64
import json
import os
import socket
from pathlib import Path

def read_image_rapid(path):
    path=Path(path)
    if path.stat().st_size>15*1024*1024:raise ValueError('Image exceeds15MB')
    runtime=Path(os.environ.get('XDG_RUNTIME_DIR','/run/user/%s'%os.getuid()))
    payload=json.dumps({'image':base64.b64encode(path.read_bytes()).decode('ascii')}).encode()+b'\n'
    with socket.socket(socket.AF_UNIX,socket.SOCK_STREAM) as sock:
        sock.settimeout(30);sock.connect(str(runtime/'somot-proof-rapid.sock'));sock.sendall(payload)
        with sock.makefile('rb') as stream:response=stream.readline(2*1024*1024+1)
    if len(response)>2*1024*1024:raise RuntimeError('OCR response too large')
    data=json.loads(response)
    if 'error' in data:raise RuntimeError(data['error'])
    return data['result']
