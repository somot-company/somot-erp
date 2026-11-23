import sys,json,math,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'custom-addons/somot_payment_proof/lib'))
from rapid_engine import group_text_rows
from reader import parse_text

class TiltTests(unittest.TestCase):
    def test_photo_geometry_preserves_field_pairs(self):
        items=json.loads((Path(__file__).parent/'fixtures/tilted_rows.json').read_text())
        result=parse_text(group_text_rows(items))
        self.assertEqual(result['amount'],'1804.00')
        self.assertEqual(result['reference'],'0012345678901')
    def test_both_tilt_directions_and_flat(self):
        for degrees in [-18,-10,0,12,22]:
            angle=math.radians(degrees);cs,sn=math.cos(angle),math.sin(angle)
            items=[]
            for x,y,w,text in [(10,100,100,'Amount'),(450,100,140,'PHP 620.00'),(10,160,160,'Reference Number'),(450,160,180,'0012345678901'),(10,220,140,'Date & Time'),(450,220,200,'Nov 23, 2026')]:
                box=[[px*cs-py*sn,px*sn+py*cs] for px,py in [(x,y),(x+w,y),(x+w,y+24),(x,y+24)]]
                items.append({'box':box,'text':text})
            result=parse_text(group_text_rows(items))
            self.assertEqual(result['amount'],'620.00',degrees)
            self.assertEqual(result['reference'],'0012345678901',degrees)

if __name__=='__main__':unittest.main()
