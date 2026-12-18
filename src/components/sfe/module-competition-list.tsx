import {Link} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {competitionsQuery} from '@/lib/sfe-data';
import {fmtDate} from '@/lib/sfe';
import {Panel,Empty,StatusPill,Pill} from './ui';
import {RpcForm} from './forms';
import {Button} from '@/components/ui/button';
export function CompetitionList({slug}:{slug:string}){
 const {data:d}=useSuspenseQuery(competitionsQuery);
 return <div className="space-y-5">{slug==='kompetisi'&&<Panel title="Buat event">{d.organizer_orgs.length?<RpcForm fn="create_competition" label="Buat draf event" fields={[{name:'_org',label:'Organisasi penyelenggara',options:Object.fromEntries(d.organizer_orgs.map(o=>[o.id,o.name])),required:true},{name:'_name',label:'Nama event',required:true},{name:'_regency',label:'Kabupaten/Kota'},{name:'_location',label:'Lokasi'},{name:'_start_date',label:'Tanggal mulai',type:'date',required:true},{name:'_end_date',label:'Tanggal selesai',type:'date',required:true},{name:'_description',label:'Deskripsi',type:'textarea'}]}/>:<Empty title="Organisasi terverifikasi diperlukan">Pengurus organisasi dapat membuat event setelah verifikasi SFE.</Empty>}</Panel>}
 <div className="grid gap-4 lg:grid-cols-2">{d.items.map(c=><Panel key={c.id} title={c.name} action={<StatusPill status={c.status}/>}><p className="text-sm text-muted-foreground">{c.org_name} · {c.regency}</p><p className="mt-2 text-sm">{fmtDate(c.start_date)} – {fmtDate(c.end_date)} · {c.location??'Lokasi belum ditetapkan'}</p><div className="mt-3 flex flex-wrap gap-2">{c.categories.map(a=><Pill key={a}>{a}</Pill>)}<Pill>{c.teams} peserta</Pill>{c.mine&&<Pill tone="info">Anda penyelenggara</Pill>}</div><Button className="mt-4" size="sm" asChild><Link to="/kompetisi/$id" params={{id:c.id}}>{slug==='pendaftaran'?'Pendaftaran & eligibility':slug==='klasemen'?'Klasemen & bracket':slug==='pertandingan'?'Jadwal & pertandingan':'Kelola / lihat event'}</Link></Button></Panel>)}</div>{!d.items.length&&<Empty title="Belum ada event">Event nyata akan tampil setelah dibuat penyelenggara.</Empty>}</div>;
}
