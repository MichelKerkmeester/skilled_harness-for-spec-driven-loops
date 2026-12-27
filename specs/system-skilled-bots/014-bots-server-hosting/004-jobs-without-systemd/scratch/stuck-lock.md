# Stuck listener lock after a number is reused

## Question

A listener takes the listen lease and then dies hard so no release runs.
The system later gives the same process number to an unrelated process.
Does a new listener refuse the lease because the number looks alive?

## Method

The script `repro-stuck-lock.mts` plants a lease naming a sleeper process.
The lease start sits one minute in the past so it passes the after-boot check.
The sleeper stands in for the unrelated process that received the old listener number.
The script then asks for the lease through `acquireListenLease`.
The sleeper was stopped by its stored pid at the end of the run.

Command run from the runtime folder:

```text
npx tsx ../../../../specs/system-skilled-bots/014-bots-server-hosting/004-jobs-without-systemd/scratch/repro-stuck-lock.mts
```

The script imports the channel module through a relative path so it runs from any copy of this tree.
The script plants a pid only lease with no start token.
A lease like that still reads by the pid rule alone after the change so a rerun still prints the refusal.

## Observed output

```text
listener number 11077 now held by an unrelated sleeper
lease startedAt 2026-12-26T09:12:04.520Z
acquireListenLease {"ok":false,"reason":"channel-listening","detail":"held by pid 11077"}
result: listener refused with channel-listening
```

The script exited with code 0 because it records the refusal as its result.

## Reading

The refusal happened on the code at the time of this proof.
A live number alone satisfied the lease check so the new listener stayed refused.
This matches the code path in `leaseLive` at that time.
This proof is a host code path proof only.
No container listener was killed here.
A container hard kill is expected to leave the same lease file on a shared state volume.
That step stays unobserved in this proof.

## After the change

New leases record a start token for the pid process.
On Linux the token holds the raw start tick count with the boot id.
Other hosts record the start text the ps command prints.
The lease check now compares that token exactly with the token of the process that holds the number now.
A mismatch reads as down so a new listener can reclaim the lease.
A lease written before the change carries no token.
Such a lease still reads by the pid rule alone.
The reused number cases in the channel tests and chain tests plant a living pid with a token that differs by one character.
Both cases failed before this token change and pass after it.
A matching token case in each test file proves a live holder still reads as held.

## Docker hard kill and reused number proof

Container sw-serve4-c ran node:22-bookworm.
It mounted volume sw-serve4-b-data at /srv/bots.
Its first process was sleep 3600.
A small stand-in listener used acquireListenLease from channel.ts.
It then held itself open with a timer.
It took the telegram lease at pid 36.
The lease token was dd52478b-1a61-4994-8741-c72b2b83374c:86844.
The lease startedAt was 2026-12-26T23:31:34.956Z.

The stand-in listener got SIGKILL.
The lease file stayed on the volume.
The container then got docker kill -s KILL.
The container exit code was 137.
The container started again.
The first exec in the new container filled numbers with sleep processes.
One sleep process then held pid 36.
Its command was sleep 600.
Its token was dd52478b-1a61-4994-8741-c72b2b83374c:87689.
The old lease still named pid 36 with the old token.

```text
pid 36 command sleep 600
old lease token dd52478b-1a61-4994-8741-c72b2b83374c:86844
holder token dd52478b-1a61-4994-8741-c72b2b83374c:87689
```

The old lease token was first replaced with the holder token.
The real telegram listener then refused the lease.

```text
bots: channel-listening: held by pid 36
listener exit 4
```

The old lease was then restored.
The same real telegram listener ran again.

```text
bots: secret-unknown: telegram is not stored, run bots secret set telegram
listener exit 4
```

No channel-listening line came out in the second run.
The listener takes the lease before its probe.
That order sits at .skilled/bin/bots.cjs line 3152.
The probe sits at .skilled/bin/bots.cjs line 3231.
The second run therefore took the lease and then refused the missing secret.
The lease file was gone after that clean exit.
A clean exit releases the lease it took.

The old lease was restored once more.
The stand-in listener ran again.
It took the lease at pid 161.

```json
{"schemaVersion":1,"pid":161,"nonce":"cf6b2d6025d92153","startedAt":"2026-12-26T23:31:55.740Z","processStartToken":"dd52478b-1a61-4994-8741-c72b2b83374c:88935"}
```

Reading: a reused number with a different token reads as down.
The new listener takes the lease.
A reused number with a matching token still reads as held.
