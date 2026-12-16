import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
const root=fileURLToPath(new URL('..',import.meta.url))
const json=(path:string)=>JSON.parse(readFileSync(resolve(root,path),'utf8'))
describe('Clock architecture',()=>{
  it('CLK-067 transitive portable core has no external runtime imports',()=>{
    const visited=new Set<string>()
    function visit(path:string){
      if(visited.has(path))return
      visited.add(path)
      const source=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true)
      const imports:string[]=[]
      function walk(node:ts.Node){
        if((ts.isImportDeclaration(node)||ts.isExportDeclaration(node))&&node.moduleSpecifier&&ts.isStringLiteral(node.moduleSpecifier))imports.push(node.moduleSpecifier.text)
        if(ts.isCallExpression(node)&&(node.expression.kind===ts.SyntaxKind.ImportKeyword||(ts.isIdentifier(node.expression)&&node.expression.text==='require'))){
          expect(node.arguments[0]&&ts.isStringLiteral(node.arguments[0]),path+' dynamic import').toBe(true)
          if(node.arguments[0]&&ts.isStringLiteral(node.arguments[0]))imports.push(node.arguments[0].text)
        }
        ts.forEachChild(node,walk)
      }
      walk(source)
      for(const spec of imports){
        expect(spec.startsWith('.'),path+' imports '+spec).toBe(true)
        const target=resolve(dirname(path),spec)
        const actual=[target,target+'.ts',target.replace(/\.js$/,'.ts'),resolve(target,'index.ts')].find(x=>existsSync(x)&&['.ts','.js','.mjs'].includes(extname(x)))
        expect(actual,spec).toBeDefined()
        if(actual)visit(actual)
      }
    }
    visit(resolve(root,'shared/core.ts'))
    expect(visited.size).toBeGreaterThan(1)
  })
  it('CLK-067 dependency modes, no owned persistence or mandatory infrastructure',()=>{
    const pkg=json('package.json'), cap=json('capability.json'), infra=json('infrastructure-requirements.json')
    expect(pkg.dependencies??{}).toEqual({})
    for(const name of ['nuxt','@nuxt-layers/ui','@nuxt-layers/error-normalisation'])expect(pkg.peerDependenciesMeta[name]?.optional).toBe(true)
    expect(cap.provides[0].capability).toBe('Clock')
    expect(infra.requirements.every((x:{optional:boolean})=>x.optional)).toBe(true)
    expect(infra.requirements.map((x:{kind:string})=>x.kind)).toEqual(['utc-synchronisation'])
  })
  it('CLK-061 distribution explicitly exposes compiled portable JS and declarations',()=>{
    const entry=json('package.json').exports['./core']
    expect(typeof entry).toBe('object')
    expect(entry?.types).toMatch(/\.d\.(?:ts|mts)$/)
    expect(entry?.import??entry?.default).toMatch(/\.(?:js|mjs)$/)
  })
})
