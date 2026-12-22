// Does the repository's own scan step (runner.ts redactText: unwrap, then match) find a stored value that holds line breaks?
import { createSecretMatcher, encodedSecretForms, unwrapEncodedRuns } from '../../../../../../.skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts';
for (const [n,v] of [['base64-like lines','fakeLineOneAAAAAAAAAAAAAAAA\nfakeLineTwoBBBBBBBBBBBBBBBB\nfakeLineThreeCCCCCCCCCCCCCC'],['PEM','-----BEGIN PRIVATE KEY-----\n'+('FAKEfake0123'.repeat(5)+'\n').repeat(3)+'-----END PRIVATE KEY-----'],['lines with spaces','one two three\nfour five six']]) {
  const m=createSecretMatcher([v,...encodedSecretForms(v),JSON.stringify(v).slice(1,-1)]);
  const plain=unwrapEncodedRuns('x '+v+' y'), js=unwrapEncodedRuns(JSON.stringify({o:v}));
  console.log(n.padEnd(20),'plain text:',m.ranges(plain.text).length?'found':'MISSED','| JSON line:',m.ranges(js.text).length?'found':'MISSED','| without unwrap:',m.ranges('x '+v+' y').length?'found':'MISSED');
}
