import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'impulso_movimiento' })
export class ImpulsoMovimiento {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  momento!: Date;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  saldo!: string;
}
