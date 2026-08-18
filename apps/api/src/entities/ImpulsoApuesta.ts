import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'impulso_apuesta' })
export class ImpulsoApuesta {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'ronda_id', type: 'bigint' })
  rondaId!: string;

  @Column({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @Column({ type: 'text' })
  direccion!: 'sube' | 'baja';

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  monto!: string;

  @Column({ type: 'boolean', default: false })
  resuelta!: boolean;

  @Column({ type: 'numeric', precision: 18, scale: 2, nullable: true })
  pago!: string | null;
}
