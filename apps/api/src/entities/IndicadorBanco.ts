import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('indicador_banco')
export class IndicadorBanco {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'empresa_id', type: 'int' })
  empresaId!: number;

  @Column({ type: 'int' })
  anio!: number;

  @Column({ type: 'int' })
  mes!: number;

  @Column({ type: 'text' })
  indicador!: string;

  @Column({ type: 'numeric' })
  valor!: string;
}
