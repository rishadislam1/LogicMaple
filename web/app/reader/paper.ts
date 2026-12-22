import {BackSide,DoubleSide,FrontSide,Mesh,MeshBasicMaterial,OrthographicCamera,PlaneGeometry,Scene,WebGLRenderer} from 'three'

// The sheet is decorative. No page text, images or private resources are rasterised.
export function paper(host:HTMLElement,direction:number){
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!context)return
  const renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:true})
  const scene=new Scene()
  const camera=new OrthographicCamera(-1,1,1,-1,.01,10)
  camera.position.z=4
  const sheet=new PlaneGeometry(2,2,48,8)
  const front=new MeshBasicMaterial({color:0xf4f8ff,side:FrontSide,transparent:true})
  const back=new MeshBasicMaterial({color:0xdce8ff,side:BackSide,transparent:true})
  const shade=new MeshBasicMaterial({color:0x080f1b,side:DoubleSide,transparent:true})
  const strip=new PlaneGeometry(.24,2)
  const shadow=new Mesh(strip,shade)
  shadow.position.z=-.2
  shadow.renderOrder=-1
  scene.add(shadow,new Mesh(sheet,front),new Mesh(sheet,back))
  const points=sheet.getAttribute('position')
  const original=points.array.slice()
  canvas.setAttribute('aria-hidden','true')
  host.append(canvas)
  renderer.setSize(Math.min(1600,host.clientWidth),Math.min(1700,host.clientHeight),false)
  return {
    draw(progress:number){
      if(context.isContextLost())throw Error('WebGL unavailable')
      const lift=Math.sin(Math.PI*progress)
      const fold=1-2*progress
      shadow.position.x=direction*(fold-.04)
      shade.opacity=.18*lift
      front.opacity=.8*lift
      back.opacity=.95*lift
      for(let i=0;i<points.count;i++){
        const x=original[i*3],y=original[i*3+1]
        const edge=fold+.09*y*lift
        const d=Math.max(0,x-edge)
        const angle=Math.min(Math.PI,d*5)
        const curled=d>0?edge+.2*Math.sin(angle)-Math.max(0,d-Math.PI*.2):x
        points.setXYZ(i,direction*curled,y,.2*(1-Math.cos(angle)))
      }
      points.needsUpdate=true
      renderer.render(scene,camera)
    },
    dispose(){
      canvas.remove()
      sheet.dispose();strip.dispose()
      front.dispose();back.dispose();shade.dispose()
      scene.clear()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
