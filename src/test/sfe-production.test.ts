import {describe,it,expect} from 'vitest';
import {defaultWorkspaceKey,heldRoles,type Me} from '@/lib/sfe';
import {csvCell,csvText} from '@/lib/sfe-export';
const account=(roles:string[],children=0):Me=>({person:{id:'test',full_name:'Test',email:null,phone:null,birth_date:null,regency:null},platform_roles:roles,memberships:[],team_assignments:[],children_count:children,pending_invitations:0,unread_notifications:0});
describe('production workspace defaults',()=>{
 it('preserves scout role as an array on a multi-role account',()=>expect(heldRoles(account(['SCT','PAD']))).toEqual(['USER','SCT','PAD']));
 it('starts a PAD+VER account in platform instead of guardian',()=>expect(defaultWorkspaceKey(account(['PAD','VER']))).toBe('platform'));
 it('gives a scout-only account its own workspace, not inaccessible platform',()=>expect(defaultWorkspaceKey(account(['SCT']))).toBe('scout'));
 it('starts a verifier-only account in verification',()=>expect(defaultWorkspaceKey(account(['VER']))).toBe('verifier'));
 it('honors a valid explicit choice even for admins',()=>expect(defaultWorkspaceKey(account(['PAD']),'wali')).toBe('wali'));
 it('does not restore a revoked workspace',()=>expect(defaultWorkspaceKey(account([]),'platform')).toBe('wali'));
});
describe('CSV exports',()=>{
 it('neutralizes spreadsheet formulas after whitespace',()=>expect(csvCell('  =HYPERLINK("x")')).toBe('"\'  =HYPERLINK(""x"")"'));
 it('preserves commas, quotes, and multiline field content',()=>expect(csvText(['Nama'],[['SSB "A", B\nC']])).toBe('\uFEFF"Nama"\r\n"SSB ""A"", B\nC"'));
});
