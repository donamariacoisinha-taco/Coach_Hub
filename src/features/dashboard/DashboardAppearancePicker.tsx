import React,{useState} from 'react';
import {LayoutGrid, Check} from 'lucide-react';
import {saveDashboardStyle,saveDashboardTheme,useDashboardAppearance,type DashboardStyle,type DashboardTheme} from './dashboardPreferences';
import './dashboardExperience.css';
const layouts:[DashboardStyle,string,string][]=[['A','Compacta','Guiados e fichas juntos'],['B','Por modalidade','Explore cada experiência'],['C','Editorial','Hoje, semana e caminhos']];
export default function DashboardAppearancePicker({owner}:{owner:string|null|undefined}){
 const {style,theme}=useDashboardAppearance(owner);
 const [failed,setFailed]=useState(false);
 return <section className="dash-appearance-picker" aria-label="Aparência da tela inicial">
  <header><LayoutGrid size={19}/><div><h2>Tela inicial do Kyron</h2><p>Escolha como quer encontrar seus treinos.</p></div></header>
  <div className="dash-style-grid" role="group" aria-label="Estilo da tela inicial">{layouts.map(([id,name,caption])=><button type="button" key={id} aria-pressed={style===id} aria-label={'Proposta '+id+' — '+name} onClick={()=>setFailed(!saveDashboardStyle(owner,id))}>
   <span className="dash-style-preview"><img src={'/dashboard-previews/style-'+id.toLowerCase()+'.webp'} alt="" loading="lazy"/>{style===id&&<span className="dash-selected"><Check size={14}/></span>}</span><strong>{name}</strong><small>{caption}</small>{id==='A'&&<small className="dash-default">Padrão</small>}
  </button>)}</div>
  <h3>Tema da tela inicial</h3><div className="dash-theme-group" role="group" aria-label="Tema da tela inicial">{([['light','Claro'],['dark','Escuro'],['system','Sistema']] as [DashboardTheme,string][]).map(([id,label])=><button type="button" key={id} aria-pressed={theme===id} onClick={()=>setFailed(!saveDashboardTheme(owner,id))}>{label}</button>)}</div>
  <p>Preferência salva neste aparelho, apenas para esta conta.</p>
  <button className="dash-reset-style" type="button" onClick={()=>{const a=saveDashboardStyle(owner,'A'),b=saveDashboardTheme(owner,'light');setFailed(!a||!b)}}>Restaurar padrão</button>
  {failed&&<p role="alert">Não foi possível salvar a preferência neste aparelho.</p>}
 </section>
}
