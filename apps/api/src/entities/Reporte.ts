import {
  Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany,
} from 'typeorm';
import { Empresa } from './Empresa';
import { Hecho } from './Hecho';

@Entity({ name: 'reporte' })
export class Reporte {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'empresa_id', type: 'bigint' })
  empresaId!: string;

  @ManyToOne(() => Empresa, (e) => e.reportes)
  @JoinColumn({ name: 'empresa_id' })
  empresa!: Empresa;

  @Column({ name: 'fecha_cierre', type: 'date' })
  fechaCierre!: string;

  @Column({ type: 'smallint' })
  anio!: number;

  @Column({ type: 'smallint' })
  trimestre!: number;

  @Column({ type: 'text' })
  periodicidad!: string;

  @Column({ name: 'fecha_reporte', type: 'date', nullable: true })
  fechaReporte!: string | null;

  @Column({ name: 'archivo_fuente', type: 'text', nullable: true })
  archivoFuente!: string | null;

  @OneToMany(() => Hecho, (h) => h.reporte)
  hechos!: Hecho[];
}
