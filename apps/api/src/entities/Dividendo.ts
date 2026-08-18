import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'dividendo' })
export class Dividendo {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'empresa_id', type: 'bigint' })
  empresaId!: string;

  @Column({ type: 'date' })
  fecha!: string;

  @Column({ type: 'numeric', precision: 18, scale: 4 })
  monto!: string;

  @Column({ type: 'text' })
  moneda!: string;

  @Column({ type: 'text' })
  fuente!: string;
}
