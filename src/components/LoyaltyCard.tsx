import type { ReactNode } from 'react'
import { Icon } from './Icon'

export function LoyaltyCard({ balance, goal, available, loading = false, action }: { balance: number | null; goal: number; available?: boolean; loading?: boolean; action?: ReactNode }) {
  if (balance === null || !Number.isFinite(balance) || balance < 0 || !Number.isInteger(goal) || goal < 1) return <p className="text-sm">{loading ? 'Cargando tus sellos…' : 'Progreso no disponible'}</p>
  const percent = Math.min(100, Math.floor(balance / goal * 100))
  return <div className="space-y-3">
    <div className="flex items-center justify-between gap-2"><p className="text-2xl font-bold">{balance}<span className="text-sm font-medium text-fidelia-mint"> / {goal} sellos</span></p><div className="flex shrink-0 items-center gap-2"><span className="text-sm">{percent}%</span>{action}</div></div>
    {goal <= 20 && <div className={'grid ' + (goal > 10 ? 'grid-cols-10 gap-1' : 'grid-cols-5 gap-2')} aria-hidden="true">{Array.from({length:goal},(_,i)=><div key={i} className={'grid aspect-square min-w-0 place-items-center rounded-full border '+(i<balance?'border-fidelia-mint bg-fidelia-mint text-fidelia-brand':i===goal-1?'border-fidelia-gold bg-fidelia-gold text-fidelia-ink':'border-white/30 text-fidelia-mint')}>{i<balance?<Icon name="check" className="size-3/5"/>:i===goal-1?<Icon name="gift" className="size-3/5"/>:<span className="text-xs">{i+1}</span>}</div>)}</div>}
    <div role="progressbar" aria-label="Progreso hacia el premio" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-fidelia-gold" style={{width:percent+'%'}}/></div>
    <p className="text-center text-sm font-semibold">{balance>=goal?'¡Meta alcanzada!':'Te faltan '+(goal-balance)+' sellos para tu premio'}</p>
    {balance>goal && <p className="text-center text-xs text-fidelia-mint">Conservas {balance-goal} sellos adicionales.</p>}
    {available===false && <p className="text-center text-sm">Premio agotado por ahora.</p>}
  </div>
}
