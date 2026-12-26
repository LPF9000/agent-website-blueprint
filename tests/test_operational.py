import copy
import sys
import unittest
from pathlib import Path
import yaml

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from validate import workflow_errors, UniqueLoader
from zap_summary import assess, origin

class OperationalSafety(unittest.TestCase):
    def load(self,name):
        path='automation/workflows/'+name+'.yml'
        return yaml.load((ROOT/path).read_text(),Loader=UniqueLoader),path

    def test_metadata_only_exception(self):
        data,path=self.load('dependabot-auto-merge')
        self.assertEqual(workflow_errors(data,path),[])
        self.assertTrue(workflow_errors(data,'other/workflows/auto.yml'))
        job=data['jobs']['queue']
        job['steps'].append({'uses':'actions/checkout@'+'a'*40,'with':{'persist-credentials':False}})
        self.assertTrue(workflow_errors(data,path))

    def test_metadata_opt_in(self):
        data,path=self.load('dependabot-auto-merge')
        data['jobs']['queue']['if']="github.actor == 'dependabot[bot]'"
        self.assertTrue(workflow_errors(data,path))

    def test_failure_only_mail(self):
        for name in ['daily-security','weekly-zap']:
            data,path=self.load(name)
            self.assertEqual(workflow_errors(data,path),[])
            step=next(s for j in data['jobs'].values() for s in j['steps'] if 'action-send-mail@' in s.get('uses',''))
            step['if']='always()'
            self.assertTrue(workflow_errors(data,path))

    def test_all_severity_audits_and_failure_propagation(self):
        for name in ['daily-security','weekly','application-ci']:
            data,_=self.load(name)
            steps=[s for j in data['jobs'].values() for s in j['steps']]
            audits=[s for s in steps if 'npm audit' in s.get('run','')]
            self.assertTrue(audits)
            for audit in audits:
                self.assertEqual(audit['run'],'npm audit --audit-level=low')
                self.assertFalse(audit.get('continue-on-error',False))
            if name=='daily-security':
                vendor=next(s for s in steps if 'vendor-advisories/scan.mjs' in s.get('run',''))
                self.assertIn('always()',vendor['if'])
                self.assertFalse(vendor.get('continue-on-error',False))

    def test_passive_report_gates(self):
        target='https://example.com'
        def report(risks):
            return {'site':[{'@name':target,'alerts':[{'riskcode':n} for n in risks]}]}
        self.assertFalse(assess(report([0,1]),target,2)[1])
        self.assertTrue(assess(report([2]),target,2)[1])
        self.assertTrue(assess(report([3]),target,0)[1])
        self.assertTrue(assess(report([]),target,3)[1])
        self.assertTrue(assess(report([]),target,1)[1])
        with self.assertRaises(ValueError):assess({'site':[]},target,0)
        with self.assertRaises(ValueError):assess(report([]),'https://other.example.com',0)
        for u in ['http://example.com','https://user@example.com','https://example.com/admin','https://example.com/?a=1']:
            with self.assertRaises(ValueError):origin(u)

if __name__=='__main__':unittest.main()
