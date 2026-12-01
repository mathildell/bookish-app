./restart.sh --stop-only
git pull origin "$(git branch --show-current)"
.venv/bin/python scripts/clean_orphans.py --execute
./restart.sh