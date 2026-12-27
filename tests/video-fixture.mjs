// Builds the small HLS bundle the player journeys read: "name length\n" followed by the bytes, repeated.
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

export function videoFixture(folder){
  const work=mkdtempSync(join(tmpdir(),'lm-video-'))
  const ffmpeg=args=>execFileSync(process.env.FFMPEG??'ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{cwd:work})
  const source=['-f','lavfi','-i','testsrc=size=1280x720:rate=25:duration=5','-f','lavfi','-i','sine=duration=5']
  try{
    ffmpeg([...source,'-frames:v','1','-update','1','poster.jpg'])
    for(const size of [360,720])
      ffmpeg([...source,'-vf',`scale=-2:${size}`,'-c:v','libx264','-profile:v','baseline','-pix_fmt','yuv420p','-g','25','-c:a','aac','-shortest',
        '-f','hls','-hls_time','2','-hls_playlist_type','vod','-hls_segment_filename',`${size}-%03d.ts`,`${size}.m3u8`])
    ffmpeg([...source,'-c:v','libx264','-profile:v','baseline','-pix_fmt','yuv420p','-c:a','aac','-shortest','-movflags','+faststart','clip.mp4'])
    const names=['poster.jpg','360.m3u8','720.m3u8',...[360,720].flatMap(size=>[0,1,2].map(n=>`${size}-00${n}.ts`))]
    const bundle=join(folder,'video.bundle')
    writeFileSync(bundle,Buffer.concat(names.flatMap(name=>{const bytes=readFileSync(join(work,name));return [Buffer.from(`${name} ${bytes.length}\n`),bytes]})))
    const clip=join(folder,'clip.mp4')
    writeFileSync(clip,readFileSync(join(work,'clip.mp4')))
    return {bundle,clip}
  }finally{rmSync(work,{recursive:true,force:true})}
}
