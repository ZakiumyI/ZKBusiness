import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'impulso_ronda' })
export class ImpulsoRonda {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'date' })
  fecha!: string;

  @Column({ name: 'empresa_id', type: 'bigint' })
  empresaId!: string;

  @Column({ name: 'precio_ref', type: 'numeric', precision: 18, scale: 4 })
  precioRef!: string;

  @Column({ name: 'precio_resultado', type: 'numeric', precision: 18, scale: 4, nullable: true })
  precioResultado!: string | null;

  @Column({ type: 'text', nullable: true })
  resultado!: 'sube' | 'baja' | 'igual' | null;

  @Column({ type: 'text', default: 'abierta' })
  estado!: 'abierta' | 'resuelta';
}
