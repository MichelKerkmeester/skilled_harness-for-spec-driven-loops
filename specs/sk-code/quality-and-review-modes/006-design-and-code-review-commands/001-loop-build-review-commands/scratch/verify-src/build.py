import re,subprocess,sys
ROOT='/Users/michelkerkmeester/MEGA/Development/Skilled/'
L=ROOT+'specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/loop.md'
need={'review-contract':['pre','rep'],'review-design-agent':['pre','doc'],'review-agent-update':['pre','doc'],'review-commands':['pre','doc'],'routing-mirrors-docs':['pre','doc'],'trial-both-commands':['pre','rep'],'local-alignment':['pre']}
bars={
'review-contract':'one contract file has a line that points P0, P1 and P2 to review-core.md, a Command, Asks, When table with one row per command that names what is asked and in which case, and a sample report with findings that passes both report checkers. The review skill and its hub name the file',
'review-design-agent':'a subagent named review-design has the permission block of review, so write, edit, patch and task are denied, a line that tells it to load the contract and one to load sk-code-frontend, one LEAF registry record for /review:design, mirrors in sync and no sk-doc warning. That it really loads them is proven by the trial item',
'review-agent-update':'the workflow of the review agent has a line that loads the contract, its output section holds the sentence that the report has the same form with and without a spec folder, the registry names /review:code as its dispatcher, the mirrors are in sync and the sk-doc checkers print no warning. That real reports have that form is proven by the trial item',
'review-commands':'both commands exist with a presentation and a workflow file, pass the sk-doc checkers and the router check with no warning, and their workflow files declare the agents: /review:design a read-only Figma reader over mcp-figma, named general-purpose and general in OpenCode, started for a Figma link, and then review-design. /review:code only review and no Figma word. The trial item proves the behaviour',
'routing-mirrors-docs':'both commands and the new agent are named, with totals that equal the files on disk, in README.md and the command index, and the agent or its total stands in the two agent READMEs, the two orchestrate files, the crosswalk, the .codex and .pi READMEs, .pi/SYNC.md and the two cli-claude-code references. The advisor bridges know both commands, each runtime link resolves to the source, and every mirror check passes',
'trial-both-commands':'four finished runs in another repository, each command with and without a spec folder. The record only names the sessions, every fact below is read from the log OpenCode itself keeps: the current command text ran, no question was asked, the right agent was started once and no other agent besides the Figma reader, each in a child session of that run, opened the contract with its read tool, changed nothing and returned a report with a finding that passes both report checkers. Without a folder no file changed. With one only the report was written, into that folder. The design run with a folder got a Figma link, and a general agent that read the mcp-figma skill called Code Mode or ran a figma-ds-cli command before the reviewer started, and its text, facts or the reason it could not read, reached the reviewer',
'local-alignment':'one full /local-alignment run finished its four lanes and its critic, each its own Mistral 5 Flash session. The verify takes the prompt, the file reads, the answer and the start time of each from the hash-chained session journal Vibe itself wrote, and rebuilds the findings from those answers, so no summary of the worker is trusted. It resolves the scope of the change again itself: the run covered every changed file outside specs and changelogs, and a lane lists each as reviewed and its journal shows the path in a tool call, except a generated mirror or a link that the critic listed as not reviewed. Each finding in scope has an entry that names its own file, edited after the run, or another edited file with a reason, or for a P1 or P2 only a written reason. The verify then runs the whole check battery of the command itself on the final files, and each check passes or has such a reason and is no P0',
}
s=open(L).read().split('\n'); out=[]; src={}
for l in s:
    m=re.match(r'\| ([a-z-]+) \|',l)
    if m and m.group(1) in need:
        n=m.group(1); cells=re.split(r'(?<!\\)\|',l); 
        js=' '.join(x.strip() for f in need[n]+[n] for x in open(f+'.js').read().split('\n') if x.strip())
        assert "'" not in js and '`' not in js,n
        v="node -e '"+js+"'"; src[n]=v
        l='|'.join(cells[:5])+'| '+bars[n]+' | '+v.replace('|','\\|')+' |'
    out.append(l)
open(L,'w').write('\n'.join(out))
for n,v in src.items():
    open(n+'.sh','w').write(v)
    r=subprocess.run(['/bin/sh','-c',v],cwd=ROOT,capture_output=True,text=True); print(n,len(v),r.returncode,(r.stdout+r.stderr)[-300:])
