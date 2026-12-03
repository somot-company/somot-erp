#!/usr/bin/env python3
"""Loopback-only HTTPS CONNECT proxy for staging Google read access.

TLS remains end-to-end. No request bodies, tokens, or tunnel contents are logged.
"""
import select
import socket
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ALLOWED_HOSTS=frozenset({'oauth2.googleapis.com','firestore.googleapis.com'})

def allowed_target(authority):
    host,sep,port=authority.lower().partition(':')
    if sep!=':' or port!='443' or host not in ALLOWED_HOSTS:
        raise ValueError('Destination not allowed')
    return host,443

class GoogleConnectHandler(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*args):
        pass
    def do_CONNECT(self):
        self.close_connection=True
        try:target=allowed_target(self.path)
        except ValueError:
            self.send_error(403,'Destination not allowed');return
        upstream=None;connected=False
        try:
            upstream=socket.create_connection(target,timeout=20)
            self.send_response(200,'Connection Established');self.end_headers();connected=True
            self.connection.settimeout(30);upstream.settimeout(30)
            while True:
                ready,_,_=select.select([self.connection,upstream],[],[],90)
                if not ready:break
                for source in ready:
                    data=source.recv(65536)
                    if not data:return
                    (upstream if source is self.connection else self.connection).sendall(data)
        except (OSError,ValueError):
            if not connected:self.send_error(502,'Upstream unavailable')
        finally:
            if upstream:upstream.close()
    def do_GET(self):self.send_error(405,'CONNECT only')
    do_POST=do_GET

class LimitedProxy(ThreadingHTTPServer):
    daemon_threads=True
    def __init__(self,*args,**kwargs):
        self.slots=threading.BoundedSemaphore(16)
        super().__init__(*args,**kwargs)
    def process_request(self,request,address):
        if not self.slots.acquire(blocking=False):
            request.close();return
        try:super().process_request(request,address)
        except BaseException:
            self.slots.release();raise
    def process_request_thread(self,request,address):
        try:super().process_request_thread(request,address)
        finally:self.slots.release()

if __name__=='__main__':
    LimitedProxy(('127.0.0.1',8182),GoogleConnectHandler).serve_forever()
