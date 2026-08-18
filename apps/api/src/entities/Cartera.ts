import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'cartera' })
export class Cartera {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @Column({ type: 'text' })
  modo!: 'inicial' | 'inicial_mensual';

  @Column({ name: 'capital_inicial', type: 'numeric', precision: 18, scale: 2 })
  capitalInicial!: string;

  @Column({ name: 'aporte_mensual', type: 'numeric', precision: 18, scale: 2 })
  aporteMensual!: string;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  efectivo!: string;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  aportado!: string;

  @Column({ type: 'date' })
  inicio!: string;

  @Column({ name: 'ultimo_aporte', type: 'date' })
  ultimoAporte!: string;

  @Column({ name: 'dividendos_recibidos', type: 'numeric', precision: 18, scale: 2, default: 0 })
  dividendosRecibidos!: string;

  @Column({ name: 'ultimo_dividendo', type: 'date', nullable: true })
  ultimoDividendo!: string | null;

  @Column({ type: 'text', default: 'principal' })
  tipo!: 'principal' | 'evento';

  @Column({ name: 'evento_id', type: 'bigint', nullable: true })
  eventoId!: string | null;
}
