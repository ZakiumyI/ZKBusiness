import { Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'follow_empresa' })
export class FollowEmpresa {
  @PrimaryColumn({ name: 'usuario_id', type: 'bigint' })
  usuarioId!: string;

  @PrimaryColumn({ name: 'empresa_id', type: 'bigint' })
  empresaId!: string;
}
