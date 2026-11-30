import { Module } from '@nestjs/common';
import { CheckinsController } from './checkins.controller';
import { TicketsController } from './tickets.controller';
import { TicketMailer } from './ticket-mailer.service';
import { TicketWhatsappService } from './ticket-whatsapp.service';
import { TicketsService } from './tickets.service';

@Module({
  controllers: [TicketsController, CheckinsController],
  providers: [TicketsService, TicketMailer, TicketWhatsappService],
  exports: [TicketsService, TicketMailer, TicketWhatsappService],
})
export class TicketsModule {}
