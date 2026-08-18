import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity({ name: 'precio' })
export class Precio {
  @PrimaryColumn({ name: 'empresa_id', type: 'bigint' })
  empresaId!: string;

  @PrimaryColumn({ type: 'date' })
  fecha!: string;

  @Column({ type: 'numeric', precision: 18, scale: 4 })
  cierre!: string;

  @Column({ type: 'text' })
  moneda!: string;
}
