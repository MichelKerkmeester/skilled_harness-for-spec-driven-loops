ITEM tooling independent=yes covers=yes fails_on_wrong=yes
ITEM converter independent=yes covers=yes fails_on_wrong=yes
ITEM pilot independent=yes covers=yes fails_on_wrong=yes
ITEM approval independent=yes covers=yes fails_on_wrong=yes
ITEM batch-tools independent=yes covers=yes fails_on_wrong=yes
ITEM batch-advisor independent=yes covers=yes fails_on_wrong=yes
ITEM batch-deep-loop independent=yes covers=yes fails_on_wrong=yes
ITEM batch-spec-kit independent=yes covers=yes fails_on_wrong=yes
ITEM batch-bots independent=yes covers=yes fails_on_wrong=yes
ITEM index independent=yes covers=yes fails_on_wrong=yes
ITEM land-catalog independent=yes covers=yes fails_on_wrong=yes
ITEM barter independent=yes covers=yes fails_on_wrong=yes
ITEM benchmark-tools independent=yes covers=yes fails_on_wrong=yes
ITEM benchmark-move independent=yes covers=yes fails_on_wrong=yes
ITEM merge-mode independent=yes covers=yes fails_on_wrong=yes
ITEM land-rest independent=yes covers=yes fails_on_wrong=yes
ITEM other-tools independent=yes covers=yes fails_on_wrong=yes
ITEM other-holyarrs independent=yes covers=yes fails_on_wrong=yes
ITEM other-transcriber independent=yes covers=yes fails_on_wrong=yes
ITEM other-moneybird independent=yes covers=yes fails_on_wrong=yes
ITEM other-proton independent=yes covers=yes fails_on_wrong=yes
ITEM other-media independent=yes covers=yes fails_on_wrong=yes
ITEM other-sync-loop independent=yes covers=no fails_on_wrong=no
FLAW other-sync-loop-covers: other() builds `before` as tree(base, home or '.', repo); for other-sync-loop home is the loop folder, so the leads_somewhere oracle inside catalog_kept only sees files under that folder, although the approved skip rule covers only links that led nowhere at base. The old page feature-catalog/output-format-gate/reference-parity.md line 44 links to ../../../Barter - Product Owner/benchmark/format/validate-output-format.cjs, which resolves to AI Systems/Barter - Product Owner/benchmark/format/validate-output-format.cjs, a file verified present at base 26f68aca0 via git ls-tree, so the link led somewhere yet is excluded from link_inventory's wanted_links; with loose() dropping whole links the line check stays silent when only the link is removed and links_hold cannot see an absent link, so the "converted without loss" clause is not checked for this live outbound link.
FLAW other-sync-loop-fails_on_wrong: a conversion that drops or de-links that reference-parity.md outbound link exits 0, because the inventory excludes it (home-scoped oracle), the loose() line comparison is unchanged when only the link goes, and links_hold only tests links that still exist; verified instance: target AI Systems/Barter - Product Owner/benchmark/format/validate-output-format.cjs exists at base 26f68aca0 but lies outside the loop home folder that other() scopes `before` to, while a repo-scoped oracle would hold the link (simulated: held=True with the full base tree).
