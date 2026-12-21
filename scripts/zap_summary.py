#!/usr/bin/env python3
"""Conservative passive ZAP report gate. No URLs, evidence or response bodies printed."""
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

def origin(value):
    u = urlsplit(value)
    if u.scheme != 'https' or not u.hostname or u.username or u.password or u.query or u.fragment or u.path not in ('','/'):
        raise ValueError('Expected approved HTTPS origin')
    if not re.fullmatch(r'[a-zA-Z0-9.-]+',u.hostname) or u.port not in (None,443):
        raise ValueError('Expected ordinary HTTPS hostname')
    return 'https://'+u.hostname.lower()

def assess(report, target, status):
    approved=origin(target)
    sites=report.get('site')
    if not isinstance(sites,list) or not sites:
        raise ValueError('Missing report sites')
    counts={0:0,1:0,2:0,3:0}
    for site in sites:
        if origin(site['@name'])!=approved:
            raise ValueError('Unexpected scan site')
        if not isinstance(site.get('alerts'),list):
            raise ValueError('Missing report alerts')
        for alert in site['alerts']:
            risk=str(alert['riskcode'])
            if risk not in ('0','1','2','3'):
                raise ValueError('Invalid alert risk')
            counts[int(risk)]+=1
    return counts, status not in (0,2) or counts[2]>0 or counts[3]>0

def main(args):
    try:
        if len(args)==2 and args[0]=='--validate-origin':
            origin(args[1]);return 0
        p,target,status=args
        path=Path(p)
        if path.stat().st_size>20_000_000:
            raise ValueError('Oversized report')
        counts,blocked=assess(json.loads(path.read_text()),target,int(status))
        message=f"Passive scan: {counts[3]} high, {counts[2]} medium, {counts[1]} low, {counts[0]} info; {'BLOCKED' if blocked else 'passed configured gate'}."
        print(message)
        import os
        if os.environ.get('GITHUB_STEP_SUMMARY'):
            with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f: f.write(message+'\n')
        return int(blocked)
    except (ValueError,TypeError,KeyError,OSError,AttributeError):
        print('Passive scan unavailable: invalid, missing or unexpected report/target',file=sys.stderr)
        return 1

if __name__=='__main__':
    sys.exit(main(sys.argv[1:]))
