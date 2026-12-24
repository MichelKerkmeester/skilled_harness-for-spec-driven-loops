. /private/tmp/claude-501/s/289729554013/scratchpad/pi-ref/tm.sh; SOCK=piref
fresh() { tm kill-server 2>/dev/null; rm -rf $R/home/storefront; cp -R $R/pristine $R/home/storefront; }
say() { tm send-keys -t s -l "$1"; sleep .3; tm send-keys -t s Enter; }
rm -f $R/out/*
fresh; up piref 120 40 $R/pi.sh; waitfor "demo • high"; sleep 1; snap pi-120-01-empty
say "The cart total is wrong when a code is entered twice. Find out why and fix it."; waitfor "Read 2 files" 40; snap pi-120-02-grouped; waitfor "now counts once" 60; sleep 1; snap pi-120-03-done
tm send-keys -t s C-o; sleep 1; snap pi-120-04-expanded; tm send-keys -t s C-o; sleep .5
say "Run the whole suite again."; sleep 9.3; snap pi-120-05-command-running
say "Then look at the receipt mail."; sleep 1; snap pi-120-06-steering
fresh; up piref 120 40 "STUB_MS=90 $R/pi.sh"; waitfor "demo • high"
say "Look at the receipt mail."; sleep 5; snap pi-120-08-thinking-live; sleep 6; tm send-keys -t s Escape; sleep 1
tm send-keys -t s -l "/"; sleep 1.5; snap pi-120-09-slash; tm send-keys -t s -l "mod"; sleep 1; snap pi-120-10-slash-filter; tm send-keys -t s C-u; tm send-keys -t s Escape; sleep .5; tm send-keys -t s C-c; sleep .3
say "Ask me how two codes should combine."; waitfor "Best code wins" 80; sleep .5; snap pi-120-20-ask-single
tm send-keys -t s Down; sleep .3; snap pi-120-21-ask-move
tm send-keys -t s n; sleep .3; tm send-keys -t s -l "Also for gift cards."; sleep .3; snap pi-120-22-ask-note; tm send-keys -t s Enter; sleep .3; snap pi-120-23-ask-note-saved
tm send-keys -t s Up; tm send-keys -t s Enter; sleep .4; tm send-keys -t s Space; tm send-keys -t s Down; tm send-keys -t s Space; sleep .4; snap pi-120-25-ask-multi-checked
tm send-keys -t s Tab; sleep .5; tm send-keys -t s Down; sleep .3; snap pi-120-27-ask-preview; tm send-keys -t s Enter; sleep .5; snap pi-120-28-ask-review
tm send-keys -t s Enter; sleep 3; snap pi-120-29-ask-sent
fresh; up piref 80 24 $R/pi.sh; waitfor "demo • high"
say "Read the price file."; waitfor "no price file yet" 60; sleep 1; snap pi-80-01-failed
say "Find out why the total is wrong."; waitfor "now counts once" 80; sleep 1; snap pi-80-02-done
say "Ask me how two codes should combine."; waitfor "Best code wins" 80; sleep .6; snap pi-80-03-ask
tm send-keys -t s Tab; sleep .2; tm send-keys -t s Tab; sleep .5; snap pi-80-04-ask-preview; tm send-keys -t s 'C-]'; sleep .5; snap pi-80-05-ask-collapsed
fresh; up piref 120 40 $R/pi-stock.sh; waitfor "demo • high"; say "Find out why the total is wrong."; waitfor "now counts once" 80; sleep 1; snap pistock-120-01-done
say "Run the whole suite again."; sleep 9;  snap pistock-120-02-running; tm kill-server
