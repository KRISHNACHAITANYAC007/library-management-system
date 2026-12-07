#!/bin/sh
set -eu
# Never reconfigure an existing set or erase data on restart.
for attempt in $(seq 1 60); do
  if mongosh --host mongo:27017 --quiet --eval '
    try {
      const s=rs.status();
      if(s.set!=="rs0") quit(2);
    } catch(e) {
      if(e.code!==94 && e.codeName!=="NotYetInitialized") quit(2);
      const result=rs.initiate({_id:"rs0",members:[{_id:0,host:"mongo:27017"}]});
      if(!result.ok) quit(2);
    }
    const c=rs.conf();
    if(c._id!=="rs0" || c.members.length!==1 || c.members[0].host!=="mongo:27017") quit(2);
    if(!db.hello().isWritablePrimary) quit(1);
  ' >/dev/null 2>&1; then
    echo "Local replica set ready"
    exit 0
  fi
  sleep 2
done
echo "Local replica set initialization/readiness failed; inspect existing configuration" >&2
exit 1
