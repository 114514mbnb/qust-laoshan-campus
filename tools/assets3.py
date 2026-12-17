import requests,concurrent.futures,io,hashlib
from PIL import Image
def get(name):
 sky=name.startswith('kloof')
 d=requests.get('https://api.polyhaven.com/files/'+name,timeout=20).json()
 f=d['tonemapped'] if sky else d['Diffuse']['1k']['jpg']
 print(f,flush=True)
 b=requests.get(f['url'],timeout=240).content
 assert hashlib.md5(b).hexdigest()==f['md5'],b[:80]
 im=Image.open(io.BytesIO(b))
 im.thumbnail((4096,2048))
 im.save('twin/'+name+'.jpg',quality=91)
with concurrent.futures.ThreadPoolExecutor() as pool:
 list(pool.map(get,['kloofendal_48d_partly_cloudy_puresky','grass_path_2','aerial_grass_rock','asphalt_02']))

