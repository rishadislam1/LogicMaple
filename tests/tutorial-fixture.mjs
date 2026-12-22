const idFor=n=>'27000000-0000-4000-8000-'+String(n).padStart(12,'0')
const id=idFor(0)
const node=(n,title)=>({id:idFor(n),title,visible:true})
const book={title:'Reading log',path:'Data literacy',stage:1,minutes:24,difficulty:'beginner',language:'en',prerequisites:'Text editor',
  parts:[{...node(1,'Sessions'),chapters:[0,1,2].map(i=>({...node(i+2,'Topic '+i),pages:[0,1].map(j=>({
    ...node(10+i*2+j,'Session '+(i*2+j)),section:'Data',text:'Observe a row',example:'12 + 18',exercise:'Add durations',
    glossary:'Time in minutes',download:'12,18',checkpoint:'Total?',answer:'30'
  }))}))}]}
export {idFor,id,book}
