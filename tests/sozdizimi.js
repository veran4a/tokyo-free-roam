for await(const f of (async function*w(d){for await(const e of Deno.readDir(d)){const p=d+'/'+e.name;if(e.isDirectory)yield* w(p);else if(p.endsWith('.js')&&!e.name.startsWith('_'))yield p;}})('src')){
  try{await import('file:///'+Deno.cwd().replaceAll('\\','/')+'/'+f);}
  catch(e){const m=String(e.message);if(e instanceof SyntaxError||!/document|window|navigator/.test(m))console.log(f,m.slice(0,300),(e.stack.match(/file:[^\n]*/)||[''])[0].slice(-60));}
}
