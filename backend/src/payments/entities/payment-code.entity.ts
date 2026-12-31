import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer.js';
import { Order } from '../../orders/entities/order.entity.js';

export type PaymentCodeStatus = 'ACTIVE' | 'EXPIRED' | 'SUPERSEDED' | 'PAID';

@Entity('PaymentCodes')
@Index('IDX_PaymentCodes_orderId_status', ['orderId', 'status'])
export class PaymentCode {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  orderId: number;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Relation<Order>;

  @Column({ type: 'varchar', length: 64, unique: true })
  code: string;

  @Column({ type: 'int', default: 1 })
  attemptNo: number;

  @Column({
    type: 'decimal',
    precision: 18,
    scale: 0,
    transformer: decimalTransformer,
  })
  amount: number;

  @Column({ type: Date })
  expiresAt: Date;

  @Column({ type: 'varchar', length: 20, default: 'ACTIVE' })
  status: PaymentCodeStatus;

  @CreateDateColumn()
  createdAt: Date;

  @Column({ type: Date, nullable: true })
  supersededAt: Date | null;

  @Column({ type: Date, nullable: true })
  paidAt: Date | null;
}
