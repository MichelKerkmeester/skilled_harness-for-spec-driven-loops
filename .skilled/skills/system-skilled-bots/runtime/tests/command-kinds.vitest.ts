// ───────────────────────────────────────────────────────────────────
// MODULE: Command Kinds Tests
// ───────────────────────────────────────────────────────────────────
//
// These tests hold the two readings of a command to their two directions: a
// kind is found wherever it may stand, and the list takes nothing it cannot
// read for certain.

import { describe, expect, it } from 'vitest';

import { commandKinds, hasSeveralActions, isListedCommand, programMentions } from '../lib/command-kinds.js';

/** The long command of the card that is read to its end. */
const LONG = 'cd dist\nfor dir in 2025-*; do\n  test -d "$dir" || continue\n  rm -r "$dir"\n  echo "$dir"\n  ls cache\ndone\ncd ..\necho "removed"';

describe('commandKinds', () => {
  it.each<[string, string[]]>([
    ['rm -r dist/2025-*', ['delete']],
    ['/bin/rm -r dist', ['delete']],
    ['rmdir dist', ['delete']],
    ['unlink dist', ['delete']],
    ['git clean -fd', ['delete']],
    ['git --git-dir=x clean -f', ['delete']],
    ['git reset --hard HEAD~1', ['delete']],
    ['git reset HEAD~1', []],
    ['find . -name "*.tmp" -delete', ['delete']],
    ['find . -name "*.tmp"', []],
    ['git push --force', ['delete']],
    ['git push -f origin main', ['delete']],
    ['git push --force-with-lease', ['delete']],
    ['git push origin main', []],
    ['mail -s notes ada@example.com', ['send']],
    ['sendmail ada@example.com', ['send']],
    ['npm publish', ['post']],
    ['cargo publish', ['post']],
    ['gh release create v1', ['post']],
    ['git merge dev', ['merge']],
    ['gh -R acme/tool pr merge 4', ['merge']],
    ['npm run deploy -- --env staging', ['deploy']],
    ['./deploy.sh', ['deploy']],
    ['vercel --prod', ['deploy']],
    ['kubectl -n prod apply -f app.yml', ['deploy']],
    ['terraform apply', ['deploy']],
    ['security find-generic-password -a ada', ['credentials']],
    ['gh auth token', ['credentials']],
    ['npm publish && rm -r dist', ['delete', 'post']],
    ['cd x; sudo -n rm -r dist', ['delete']],
    ['if true; then rm -r dist; fi', ['delete']],
    ['TOKEN=$(gh auth token) ./run.sh', ['credentials']],
    ['echo "`terraform apply`"', ['deploy']],
    ["echo $'\\''; vercel; echo \\'", ['deploy']],
    ['git commit -m x', []],
    ['curl https://example.com', []],
    ['./clean.sh', []],
    ['cat old-mail.txt', []],
    ['echo "a; rm -r dist"', []],
    ['', []],
  ])('reads %j', (command, kinds) => {
    expect(commandKinds(command)).toEqual(kinds);
  });
});

describe('programMentions', () => {
  it('finds a program wherever it stands, and none in plain words', () => {
    expect(programMentions('timeout 60 terraform apply')).toEqual(['deploy']);
    expect(programMentions("bash -c 'sudo -u bob gh auth token'")).toEqual(['credentials']);
    expect(programMentions('mv a b')).toEqual([]);
  });
});

describe('hasSeveralActions', () => {
  it('counts the parts that name a kind', () => {
    expect(hasSeveralActions('rm -r dist')).toBe(false);
    expect(hasSeveralActions(LONG)).toBe(false);
    expect(hasSeveralActions('rm -r dist; rm -r tmp')).toBe(true);
    expect(hasSeveralActions('rm -r dist && npm publish')).toBe(true);
  });
});

describe('isListedCommand', () => {
  it.each([
    'rm -r dist/2025-*',
    'rm -r tmp 2>/dev/null',
    'rm -r tmp >/dev/null 2>/dev/null; true',
    'mkdir -p a && cd a && ls | cat',
    'if test -d x; then rm -r x; else echo none; fi',
    'while true; do rm x; continue; done',
    'rm -r \\\n  dist',
  ])('takes %j', (command) => {
    expect(isListedCommand(command)).toBe(true);
  });

  it.each([
    'do ./clean.sh',
    'then ./clean.sh',
    'if ./clean.sh',
    'rm -r tmp > x',
    'rm -r tmp; cat rules > ~/.zshrc',
    'rm -r tmp && cp hook.sh .husky/pre-commit',
    'rm -r tmp && ./clean.sh',
    'rm -r tmp & ./clean.sh',
    'rm -r tmp | ./clean.sh',
    'rm -r tmp\n./clean.sh',
    'mv a b',
    'touch a',
    "rm *(e:'./x.sh':)",
    'rm "$(./x.sh)"',
    'rm `./x.sh`',
    'echo "a > b"',
    'cat < rules',
    'rm x >/dev/null/../y',
    'rm x >>/dev/null',
    'git --git-dir=x clean -f',
    // The program `core.fsmonitor` names runs with it.
    'git clean -fd',
    // The text is bound and the value is not.
    'rm -r "$dir"',
    "rm -r '$dir'",
    LONG,
    // Each of these can make the next rm another program.
    'for PATH in ./bin; do rm -r tmp; done',
    'printf -v PATH ./bin; rm -r tmp',
    "printf %d 'PATH=5'; rm -r tmp",
    "while true; do continue 'PATH=5'; done; rm -r tmp",
    "test -t 'PATH=5'; rm -r tmp",
    "test -v 'path[PATH=5]'; rm -r tmp",
    "test -d x -o -t 'PATH=5'; rm -r tmp",
    'git push --force',
    './rm -r dist',
    '/tmp/rm -r dist',
    '"rm" -r dist',
    'PATH=. rm -r dist',
    "rm -r 'dist",
    'rm -r dist\\',
    // Each of these hides a second program from a reader that follows quotes in another way than the shell.
    "echo $'\\'' ; ./x.sh ; echo \\'",
    "echo # it's\n./x.sh; echo 'x",
    "rm x # '; ./x.sh '",
    'echo "${x:-"a;b"}"',
    'rm ${(e)x}',
    'for x in a; do ./clean.sh; done',
    'for x in a',
    'done',
    '',
    '  \n ',
  ])('refuses %j', (command) => {
    expect(isListedCommand(command)).toBe(false);
  });
});
