import { IsString, IsEmail, IsNumber, IsOptional, IsArray, ValidateNested, IsDate } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateUserDTO {
  @IsEmail()
  email!: string;

  @IsString()
  name!: string;
}

export class UpdateUserDTO {
  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  name?: string;
}

export class CreateOrderDTO {
  @IsString()
  userId!: string;

  @IsString()
  orderNumber!: string;

  @IsNumber()
  totalAmount!: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDTO)
  items!: CreateOrderItemDTO[];
}

export class CreateOrderItemDTO {
  @IsString()
  productId!: string;

  @IsNumber()
  quantity!: number;

  @IsNumber()
  price!: number;
}

export class CreateShipmentDTO {
  @IsString()
  orderId!: string;

  @IsString()
  trackingNumber!: string;

  @IsString()
  carrier!: string;

  @IsOptional()
  @IsDate()
  @Type(() => Date)
  estimatedDelivery?: Date;
}

export class CreateTrackingEventDTO {
  @IsString()
  shipmentId!: string;

  @IsString()
  status!: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  details?: string;
}

export class UserResponseDTO {
  id!: string;
  email!: string;
  name!: string;
  createdAt!: Date;
  updatedAt!: Date;
}

export class OrderResponseDTO {
  id!: string;
  userId!: string;
  orderNumber!: string;
  status!: string;
  totalAmount!: number;
  items!: OrderItemResponseDTO[];
  createdAt!: Date;
  updatedAt!: Date;
}

export class OrderItemResponseDTO {
  id!: string;
  productId!: string;
  quantity!: number;
  price!: number;
}

export class ShipmentResponseDTO {
  id!: string;
  orderId!: string;
  trackingNumber!: string;
  carrier!: string;
  status!: string;
  estimatedDelivery?: Date;
  actualDelivery?: Date;
  createdAt!: Date;
  updatedAt!: Date;
}

export class TrackingEventResponseDTO {
  id!: string;
  shipmentId!: string;
  timestamp!: Date;
  status!: string;
  location?: string;
  details?: string;
  createdAt!: Date;
}

export class IngestOrderDTO {
  @IsString()
  userId!: string;

  @IsString()
  orderNumber!: string;

  @IsNumber()
  @IsOptional()
  confidence?: number;

  @IsArray()
  @IsOptional()
  lowConfidenceFields?: string[];

  @ValidateNested()
  @Type(() => CreateOrderDTO)
  order!: CreateOrderDTO;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateShipmentDTO)
  @IsOptional()
  shipments?: CreateShipmentDTO[];
}

export class UserCorrectionDTO {
  @IsString()
  userId!: string;

  @IsString()
  parsedOrderId!: string;

  @IsString()
  fieldName!: string;

  @IsOptional()
  originalValue?: unknown;

  correctedValue!: unknown;

  @IsString()
  @IsOptional()
  reason?: string;
}

export class DeliveryAlertDTO {
  @IsString()
  shipmentId!: string;

  @IsString()
  alertType!: 'address_issue' | 'delivery_delay' | 'custom_review' | 'high_value';

  @IsString()
  severity!: 'low' | 'medium' | 'high';

  @IsString()
  message!: string;
}

export class ParsedOrderResponseDTO {
  id!: string;
  rawData!: Record<string, unknown>;
  order!: OrderResponseDTO;
  shipments!: ShipmentResponseDTO[];
  lowConfidenceFields!: string[];
  confidence!: number;
  createdAt!: Date;
  updatedAt!: Date;
}
