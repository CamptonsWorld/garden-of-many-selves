import json, struct, numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(path):
    b=open(path,'rb').read()
    jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl])
    off=20+jl; bl=struct.unpack('<I',b[off:off+4])[0]; bin_=b[off+8:off+8+bl]
    return j, bin_
def acc(j, bin_, i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
    dt=CT[a['componentType']]; n=NC[a['type']]
    start=bv.get('byteOffset',0)+a.get('byteOffset',0)
    stride=bv.get('byteStride',0); isz=np.dtype(dt).itemsize*n
    if stride and stride!=isz:
        raw=np.frombuffer(bin_, np.uint8, a['count']*stride, start).reshape(a['count'],stride)[:, :isz]
        arr=np.ascontiguousarray(raw).view(dt).reshape(a['count'],n)
    else:
        arr=np.frombuffer(bin_, dt, a['count']*n, start).reshape(a['count'],n)
    if a.get('normalized'):
        arr=arr.astype(np.float32)/np.iinfo(dt).max
    return arr.copy()
def image(j, bin_, i):
    im=j['images'][i]; bv=j['bufferViews'][im['bufferView']]
    s=bv.get('byteOffset',0); return bin_[s:s+bv['byteLength']]
class Writer:
    def __init__(s): s.bin=bytearray(); s.j={'asset':{'version':'2.0','generator':'garden lumina rig'},'buffers':[],'bufferViews':[],'accessors':[]}
    def view(s, data, target=None):
        while len(s.bin)%4: s.bin.append(0)
        bv={'buffer':0,'byteOffset':len(s.bin),'byteLength':len(data)}
        if target: bv['target']=target
        s.bin+=data; s.j['bufferViews'].append(bv); return len(s.j['bufferViews'])-1
    def accessor(s, arr, type_, target=None, minmax=False, normalized=False):
        arr=np.ascontiguousarray(arr)
        ct={np.dtype(np.float32):5126,np.dtype(np.uint32):5125,np.dtype(np.uint16):5123,np.dtype(np.uint8):5121,np.dtype(np.int16):5122}[arr.dtype]
        v=s.view(arr.tobytes(), target)
        a={'bufferView':v,'componentType':ct,'count':int(arr.shape[0]),'type':type_}
        if normalized: a['normalized']=True
        if minmax:
            r=arr.reshape(arr.shape[0],-1); a['min']=r.min(0).tolist(); a['max']=r.max(0).tolist()
        s.j['accessors'].append(a); return len(s.j['accessors'])-1
    def save(s, path):
        while len(s.bin)%4: s.bin.append(0)
        s.j['buffers']=[{'byteLength':len(s.bin)}]
        js=json.dumps(s.j,separators=(',',':')).encode()
        while len(js)%4: js+=b' '
        out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(s.bin))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(s.bin),b'BIN\x00')+bytes(s.bin)
        open(path,'wb').write(out)
