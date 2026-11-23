"""RapidOCR adapter shared by the isolated local worker and benchmark."""
import hashlib
import io
import time
import math
from statistics import median
from reader import parse_text
from PIL import Image, ImageOps

def group_text_rows(items):
    """Compare baselines in deskewed coordinates, not axis-aligned box heights.

    On tilted photos a wide label's bounding box can span two rows. Estimate
    page tilt from long text edges, then project centers/heights onto that axis.
    Original OCR boxes remain unchanged as evidence.
    """
    angles=[]
    for item in items:
        b=item['box'];dx=b[1][0]-b[0][0];dy=b[1][1]-b[0][1]
        height=math.hypot(b[3][0]-b[0][0],b[3][1]-b[0][1])
        if dx>0 and math.hypot(dx,dy)>height*2 and len(item['text'])>=4:
            angle=math.atan2(dy,dx)
            if abs(angle)<=math.radians(30):angles.append(angle)
    angle=median(angles) if len(angles)>=3 else 0
    sn,cs=math.sin(angle),math.cos(angle)
    projected=[]
    for item in items:
        b=item['box'];cx=sum(p[0] for p in b)/4;cy=sum(p[1] for p in b)/4
        y=cy*cs-cx*sn;x=cx*cs+cy*sn
        h=max(1,(math.hypot(b[3][0]-b[0][0],b[3][1]-b[0][1])+math.hypot(b[2][0]-b[1][0],b[2][1]-b[1][1]))/2)
        projected.append(dict(item,row_y=y,row_x=x,row_h=h))
    lines=[]
    for item in sorted(projected,key=lambda w:(w['row_y'],w['row_x'])):
        choices=[line for line in lines if abs(line['y']-item['row_y'])<=min(item['row_h'],line['h'])*.55]
        line=min(choices,key=lambda row:abs(row['y']-item['row_y'])) if choices else None
        if line is None:lines.append({'y':item['row_y'],'h':item['row_h'],'items':[item]})
        else:
            line['items'].append(item)
            line['y']=median(w['row_y'] for w in line['items'])
            line['h']=median(w['row_h'] for w in line['items'])
    return '\n'.join(' '.join(w['text'] for w in sorted(line['items'],key=lambda w:w['row_x'])) for line in sorted(lines,key=lambda row:row['y']))

class RapidProofReader:
    def __init__(self):
        from rapidocr import RapidOCR
        self.engine=RapidOCR(params={'EngineConfig.onnxruntime.intra_op_num_threads':2,'EngineConfig.onnxruntime.inter_op_num_threads':1})

    def read(self, content):
        import numpy as np
        if len(content)>15*1024*1024:raise ValueError('Image exceeds15MB')
        with Image.open(io.BytesIO(content)) as image:
            if image.format not in ('PNG','JPEG','WEBP'):raise ValueError('Unsupported image format')
            if image.width*image.height>20_000_000:raise ValueError('Image exceeds20MP')
            # RapidOCR numpy input uses OpenCV BGR ordering.
            pixels=np.array(ImageOps.exif_transpose(image).convert('RGB'))[:,:,::-1].copy()
        started=time.perf_counter();result=self.engine(pixels)
        # A sideways phone photo gives tall text boxes. Rotate the full image
        # before grouping rows; per-line recognition alone cannot fix row order.
        tall=sum(1 for box,text in zip(result.boxes if result.boxes is not None else [],result.txts or [])
                 if len(text)>3 and max(p[1] for p in box)-min(p[1] for p in box)>1.5*(max(p[0] for p in box)-min(p[0] for p in box)))
        rotated=False
        if tall>=4 and tall>len(result.txts or [])*.6:
            pixels=np.rot90(pixels,3).copy();result=self.engine(pixels);rotated=True
        items=[]
        for box,text,score in zip(result.boxes if result.boxes is not None else [],result.txts or [],result.scores or []):
            pts=box.tolist();ys=[p[1] for p in pts];xs=[p[0] for p in pts]
            items.append({'text':text,'score':float(score),'box':pts,'x':min(xs),'y':sum(ys)/4,'h':max(ys)-min(ys)})
        text=group_text_rows(items)
        output=parse_text(text)
        output.update(engine='rapidocr',image_sha256=hashlib.sha256(content).hexdigest(),
            ocr_mean_confidence=round(sum(x['score'] for x in items)/len(items)*100,2) if items else None,
            elapsed_seconds=round(time.perf_counter()-started,3),ocr_regions=items)
        if rotated:output['warnings'].append('sideways_image_rotated_verify_fields')
        if not items or output['ocr_mean_confidence']<80:output['warnings'].append('low_ocr_confidence')
        return output
