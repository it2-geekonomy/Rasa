import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class AttendeeDto {
  @ApiProperty({ example: 'Asha Rao', maxLength: 150 })
  @IsString()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ example: 'asha@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '9845012345' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/)
  phone?: string;
}

export class CreateBookingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  eventSessionId: string;

  @ApiPropertyOptional({
    description: 'Seat hold token. Required for a seat-based session.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  holdToken?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 50,
    description: 'Participant count. Required for capacity-based and free sessions.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  quantity?: number;

  @ApiPropertyOptional({ type: [AttendeeDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AttendeeDto)
  attendees?: AttendeeDto[];

  @ApiPropertyOptional({
    type: [String],
    description:
      'Fusion Express seat IDs that are complimentary. One free seat per paid Fusion seat outside rows X–ZC.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  complimentaryEventSeatIds?: string[];

  @ApiProperty({ example: 'Asha Rao', maxLength: 150 })
  @IsString()
  @MaxLength(150)
  customerName: string;

  @ApiProperty({ example: 'asha@example.com' })
  @IsEmail()
  customerEmail: string;

  @ApiProperty({ example: '9845012345' })
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/)
  customerPhone: string;
}

export class BookingStatusQueryDto {
  @ApiProperty({ example: 'asha@example.com' })
  @IsEmail()
  email: string;
}

export class BookingLookupQueryDto extends BookingStatusQueryDto {
  @ApiProperty({ example: 'RASA1A2B3C4D5E' })
  @IsString()
  @MaxLength(50)
  reference: string;
}

export class CartItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  eventSessionId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  holdToken?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Ticket quantity must be a whole number.' })
  @Min(1, { message: 'Please select at least 1 ticket.' })
  @Max(50, { message: 'You can book up to 50 tickets per event at a time.' })
  quantity?: number;

  @ApiPropertyOptional({ type: [AttendeeDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'Please add at least 1 attendee.' })
  @ArrayMaxSize(50, { message: 'You can book up to 50 tickets per event at a time.' })
  @ValidateNested({ each: true })
  @Type(() => AttendeeDto)
  attendees?: AttendeeDto[];

  @ApiPropertyOptional({
    type: [String],
    description:
      'Fusion Express seat IDs that are complimentary. One free seat per paid Fusion seat outside rows X–ZC.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  complimentaryEventSeatIds?: string[];
}

export class CreateCartBookingDto {
  @ApiProperty({ example: 'Asha Rao', maxLength: 150 })
  @IsString()
  @MaxLength(150, { message: 'Name is too long.' })
  customerName: string;

  @ApiProperty({ example: 'asha@example.com' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  customerEmail: string;

  @ApiProperty({ example: '9845012345' })
  @IsString()
  @Matches(/^[0-9+\-\s]{8,20}$/, { message: 'Please enter a valid phone number.' })
  customerPhone: string;

  @ApiProperty({ type: [CartItemDto], minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1, { message: 'Please add at least one event to your cart.' })
  @ArrayMaxSize(10, { message: 'You can book up to 10 events in a single checkout.' })
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items: CartItemDto[];
}

export class CancelPendingBookingsDto {
  @ApiProperty({ type: [String], minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsUUID('4', { each: true })
  bookingIds: string[];

  @ApiProperty({ example: 'asha@example.com' })
  @IsEmail()
  email: string;
}

export class TicketPdfDto {
  @ApiProperty({ type: [String], minItems: 1, maxItems: 20 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsUUID('4', { each: true })
  bookingIds: string[];

  @ApiProperty({ example: 'asha@example.com' })
  @IsEmail()
  email: string;
}
