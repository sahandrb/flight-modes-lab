# Dump one Simulink subsystem (blocks, params, wiring) from an unzipped .slx blockdiagram.xml
import sys, xml.etree.ElementTree as ET
tree=ET.parse(sys.argv[1]); name=sys.argv[2]; which=int(sys.argv[3]) if len(sys.argv)>3 else 0
cands=[b for b in tree.iter('Block') if (b.get('SID')==name[4:] if name.startswith('sid:') else b.get('Name')==name)]
sysb=cands[which].find('System')
blocks={}
for b in sysb.findall('Block'):
    ps={p.get('Name'):(p.text or '') for p in b.findall('P')}
    keep={k:v for k,v in ps.items() if k in('Gain','Inputs','Operator','Value','GotoTag','Table','BreakpointsData','Port','Expr','Expression','IndexParamArray','Elements','Multiplication','ListOfSigns','NumberOfTableDimensions','OutputIndex','Indices','Function','OutputSignals','InputSignals','Threshold','Criteria','UpperLimit','LowerLimit','MATLABFcn','Script','Number','SampleTime','Coefs','Coefficients','InitialCondition','Numerator','Denominator','RowIndex','ColumnIndex','Table','BreakpointsForDimension1','InputValues','OutputValues','Elements')}
    blocks[b.get('SID')]=(b.get('BlockType'),b.get('Name').replace('\n',' '),keep)
for s,(t,n,k) in blocks.items(): print(s,t,repr(n),k)
def ends(l):
    src=l.find("P[@Name='Src']"); out=[]
    for d in l.iter('P'):
        if d.get('Name')=='Dst': out.append(d.text)
    return (src.text if src is not None else None), out
for l in sysb.findall('Line'):
    s,ds=ends(l)
    sid,port=s.split('#'); 
    for d in ds:
        did,dp=d.split('#'); print(f"  {blocks.get(sid,('?',sid))[1]}[{port}] -> {blocks.get(did,('?',did))[1]}[{dp}]")
