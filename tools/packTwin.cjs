const fs=require('node:fs');
const {buildSync}=require('esbuild');
process.chdir(require('node:path').resolve(__dirname,'..'));
const read=p=>fs.readFileSync(p,'utf8');
const script=buildSync({entryPoints:['twin/main.js'],bundle:true,write:false,format:'iife',target:'es2020',minify:true}).outputFiles[0].text;
const images=Object.fromEntries(fs.readdirSync('twin').filter(n=>n.endsWith('.jpg')&&n!=='sky.jpg').map(n=>[n.split('.')[0],'data:image/jpeg;base64,'+fs.readFileSync('twin/'+n).toString('base64')]));
const bundle=['const IMAGES='+JSON.stringify(images)+';',read('data/campus.js'),script].join('\n').replace(/<\/script/gi,'<\\/script');
const html=read('twin/view.html')
  .replace('mark.svg',()=> 'data:image/svg+xml;base64,'+fs.readFileSync('twin/mark.svg').toString('base64'))
  .replace('/* CSS */',()=>read('twin/view.css'))
  .replace('/* BUNDLE */',()=>bundle)
  .replace('</head>',()=>'<!-- Three.js\n'+read('node_modules/three/LICENSE')+'-->\n</head>');
const dst=process.argv.includes('--pages')?'docs/index.html':'campus.html';
if(dst.startsWith('docs/'))fs.mkdirSync('docs',{recursive:true});
fs.writeFileSync(dst,html);
console.log(dst,fs.statSync(dst).size,'bytes');


