import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity({ name: 'impulso_saldo' })
export class ImpulsoSaldo {
  @PrimaryColumn({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @Column({ type: 'numeric', precision: 18, scale: 2, default: 1000 })
  saldo!: string;

  @Column({ type: 'numeric', precision: 18, scale: 2, default: 1000 })
  maximo!: string;

  @Column({ name: 'ultimo_bono', type: 'date', nullable: true })
  ultimoBono!: string | null;
}
