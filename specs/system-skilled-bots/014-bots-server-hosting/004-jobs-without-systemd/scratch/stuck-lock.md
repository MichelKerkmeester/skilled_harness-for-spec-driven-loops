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
