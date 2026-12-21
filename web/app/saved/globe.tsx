import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import countries from 'world-countries'

function position([lat,lon]:number[]) {
  return new THREE.Vector3().setFromSphericalCoords(1.015,THREE.MathUtils.degToRad(90-lat),THREE.MathUtils.degToRad(lon))
}

export default function Globe({codes,bn}:{codes:string[];bn:boolean}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [focus,choose] = useState(codes[0])
  const [error,fail] = useState(false)
  const available = countries.filter(c => codes.includes(c.cca2))
  useEffect(() => {
    const node = canvas.current
    if (!node) return
    const context = node.getContext('webgl2',{antialias:true})
    if (!context) { fail(true); return }
    const renderer = new THREE.WebGLRenderer({canvas:node,context})
    renderer.setSize(640,640,false)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#080F1B')
    const camera = new THREE.PerspectiveCamera(44,1,.1,10)
    const sphere = new THREE.SphereGeometry(1,36,18)
    const earth = new THREE.Mesh(sphere,new THREE.MeshBasicMaterial({color:'#102E46'}))
    scene.add(earth)
    const grid = new THREE.LineSegments(new THREE.WireframeGeometry(sphere),new THREE.LineBasicMaterial({color:'#329DD2',transparent:true,opacity:.28}))
    scene.add(grid)
    const points = new THREE.Points(new THREE.BufferGeometry().setFromPoints(countries.map(c => position(c.latlng))),
      new THREE.PointsMaterial({color:'#329DD2',size:.013}))
    scene.add(points)
    const marker = new THREE.SphereGeometry(.022,12,10)
    const pin = new THREE.MeshBasicMaterial({color:'#FF4C2B'})
    for (const c of available) {
      const dot = new THREE.Mesh(marker,pin)
      dot.position.copy(position(c.latlng))
      scene.add(dot)
    }
    camera.position.copy(position((available.find(c => c.cca2 === focus) ?? available[0]).latlng)).multiplyScalar(2.8)
    camera.lookAt(0,0,0)
    renderer.render(scene,camera)
    return () => {
      for (const obj of [sphere,earth.material,grid.geometry,grid.material,points.geometry,points.material,marker,pin,renderer]) obj.dispose()
    }
  },[available,focus])
  if (error || !available.length) return <p>{bn?'উপরের তালিকা ব্যবহার করুন।':'Globe unavailable. Use the list above.'}</p>
  return <div className="geo">
    <canvas aria-hidden="true" ref={canvas}/>
    <p>{bn?'আনুমানিক দেশকেন্দ্র, ক্যাম্পাস নয়।':'Approximate country centres, not campus locations.'}</p>
    {available.map(c => <button key={c.cca2} onClick={() => choose(c.cca2)} aria-pressed={c.cca2===focus}>{c.name.common}</button>)}
    <p><a href="https://github.com/mledoze/countries" rel="noreferrer">World Countries</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noreferrer">ODbL 1.0</a></p>
  </div>
}
