//colis.controller.ts
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { ColisService } from '../services/colis.service';
import { uploadImageBufferToCloudinary } from '../middlewares/upload';
import { subscribeToColis } from '../services/colisEvents';
import { toPublicColis } from '../utils/publicColis';

export class ColisController {
  /**
   * POST /colis
   * Create a new colis (Always creates ONE document, one command = one document)
   */
  static async createColis(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body ?? {};

      const {
        senderName,
        senderPhone,
        receiverName,
        receiverPhone,
        fromCity,
        toCity,
        weight,
        price,
        quantity,
        isPaid,
        isADomicile,
        status,
        date,
        description,
        direction,
      } = body;

      const image = req.file
        ? await uploadImageBufferToCloudinary(req.file.buffer)
        : req.body.image;

      if (!senderName || !senderPhone || !receiverName || !receiverPhone || !fromCity || !toCity || weight === undefined || price === undefined) {
        res.status(400).json({
          message: 'Sender name, sender phone, receiver name, receiver phone, departure city, destination city, weight, and price are required',
        });
        return;
      }

      const colis = await ColisService.createColis({
        senderName,
        senderPhone,
        receiverName,
        receiverPhone,
        fromCity,
        toCity,
        weight,
        price,
        quantity,
        isPaid,
        isADomicile,
        status,
        date,
        description,
        image,
        direction,
      });

      res.status(201).json({
        message: 'Colis created successfully',
        colis,
      });
    } catch (error: any) {
      if (
        error.name === 'ValidationError' ||
        error.message?.includes('required') ||
        error.message?.includes('must be') ||
        error.message?.includes('cannot be empty')
      ) {
        res.status(400).json({ message: error.message });
        return;
      }

      console.error('Create Colis Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * GET /colis
   * Return all colis with optional filters
   */
  static async getAllColis(req: Request, res: Response): Promise<void> {
    try {
      const { status, direction, fromCity, toCity } = req.query;
      const filter: Record<string, any> = {};

      if (status) filter.status = status;
      if (direction) filter.direction = direction;
      if (fromCity) filter.fromCity = fromCity;
      if (toCity) filter.toCity = toCity;

      const colis = await ColisService.getAllColis(filter);

      res.status(200).json({
        message: 'Colis retrieved successfully',
        count: colis.length,
        colis,
      });
    } catch (error: any) {
      console.error('Get All Colis Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * GET /colis/:id
   * Find a colis using its MongoDB ID
   */
  static async getColisById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
        res.status(400).json({ message: 'Invalid colis ID' });
        return;
      }

      const colis = await ColisService.getColisById(id as string);

      res.status(200).json({
        message: 'Colis retrieved successfully',
        colis,
      });
    } catch (error: any) {
      if (error.message === 'Invalid colis ID' || error.name === 'CastError') {
        res.status(400).json({ message: error.message });
        return;
      }

      if (error.message === 'Colis not found') {
        res.status(404).json({ message: error.message });
        return;
      }

      console.error('Get Colis By ID Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * PUT /colis/:id
   * Update colis by ID
   */
  static async updateColis(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
        res.status(400).json({ message: 'Invalid colis ID' });
        return;
      }

      const uploadedImageUrl = req.file
        ? await uploadImageBufferToCloudinary(req.file.buffer)
        : undefined;

      const updatePayload = {
        ...(req.body ?? {}),
        ...(uploadedImageUrl ? { image: uploadedImageUrl } : {}),
      };
      const colis = await ColisService.updateColis(id as string, updatePayload);

      res.status(200).json({
        message: 'Colis updated successfully',
        colis,
      });
    } catch (error: any) {
      if (
        error.message === 'Invalid colis ID' ||
        error.message?.includes('cannot be empty') ||
        error.message?.includes('must be provided') ||
        error.message?.includes('must be') ||
        error.name === 'ValidationError' ||
        error.name === 'CastError'
      ) {
        res.status(400).json({ message: error.message });
        return;
      }

      if (error.message === 'Colis not found') {
        res.status(404).json({ message: error.message });
        return;
      }

      console.error('Update Colis Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * DELETE /colis/:id
   * Delete a colis by ID
   */
  static async deleteColis(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (!id || !mongoose.Types.ObjectId.isValid(id as string)) {
        res.status(400).json({ message: 'Invalid colis ID' });
        return;
      }

      const colis = await ColisService.deleteColis(id as string);

      res.status(200).json({
        message: 'Colis deleted successfully',
        colis,
      });
    } catch (error: any) {
      if (error.message === 'Invalid colis ID' || error.name === 'CastError') {
        res.status(400).json({ message: error.message });
        return;
      }

      if (error.message === 'Colis not found') {
        res.status(404).json({ message: error.message });
        return;
      }

      console.error('Delete Colis Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * PATCH/PUT /colis/bulk/status
   * Update status for multiple colis by IDs
   */
  static async updateStatusBulk(req: Request, res: Response): Promise<void> {
    try {
      const { ids, status } = req.body ?? {};

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        res.status(400).json({
          message: 'ids must be a non-empty array of MongoDB ObjectIds',
        });
        return;
      }

      if (!status || typeof status !== 'string') {
        res.status(400).json({ message: 'status is required' });
        return;
      }

      const result = await ColisService.updateStatusBulk(ids, status as any);

      if (result.matchedCount === 0) {
        res.status(404).json({ message: 'No matching colis found' });
        return;
      }

      res.status(200).json({
        message: `${result.modifiedCount} colis status updated to '${status}'`,
        matchedCount: result.matchedCount,
        modifiedCount: result.modifiedCount,
        status,
        colis: result.colis,
      });
    } catch (error: any) {
      if (
        error.message?.includes('Invalid colis ID') ||
        error.message?.includes('ids must be') ||
        error.message?.includes('Invalid status value') ||
        error.name === 'ValidationError' ||
        error.name === 'CastError'
      ) {
        res.status(400).json({ message: error.message });
        return;
      }

      console.error('Bulk Update Status Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * DELETE /colis/bulk
   * Delete multiple colis by IDs
   */
  static async deleteColisBulk(req: Request, res: Response): Promise<void> {
    try {
      const { ids } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        res.status(400).json({
          message: 'ids must be a non-empty array of MongoDB ObjectIds',
        });
        return;
      }

      const deletedCount = await ColisService.deleteColisBulk(ids);

      res.status(200).json({
        message: `${deletedCount} colis deleted successfully`,
        deletedCount,
      });
    } catch (error: any) {
      if (
        error.message?.includes('Invalid colis ID') ||
        error.message?.includes('ids must be') ||
        error.name === 'CastError'
      ) {
        res.status(400).json({ message: error.message });
        return;
      }

      console.error('Bulk Delete Colis Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * DELETE /colis/all
   * Delete all colis
   */
  static async deleteAllColis(_req: Request, res: Response): Promise<void> {
    try {
      const deletedCount = await ColisService.deleteAllColis();

      res.status(200).json({
        message: `All colis deleted successfully (${deletedCount} documents removed)`,
        deletedCount,
      });
    } catch (error: any) {
      console.error('Delete All Colis Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * GET /colis/track/:query
   * Find a colis by its MongoDB ObjectId OR its ncommand string.
   * Returns 200 + { colis } on hit, 404 when not found.
   */
  static async trackColis(req: Request, res: Response): Promise<void> {
    try {
      const query = req.params.query as string;

      if (!query || !query.trim()) {
        res.status(400).json({ message: 'Tracking query is required' });
        return;
      }

      const colis = await ColisService.trackColis(query);

      if (!colis) {
        res.status(404).json({ message: 'Colis not found' });
        return;
      }

      res.status(200).json({ message: 'Colis found', colis: toPublicColis(colis) });
    } catch (error: any) {
      console.error('Track Colis Error:', error);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * GET /colis/track/:query/live — public, Server-Sent Events.
   * Sends the colis now, then again every time it is updated (status, etc.),
   * so the website tracking page refreshes by itself.
   */
  static async trackColisLive(req: Request, res: Response): Promise<void> {
    try {
      const colis = await ColisService.trackColis(String(req.params.query || ''));
      if (!colis) {
        res.status(404).json({ message: 'Colis not found' });
        return;
      }

      res.status(200).set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no', // no buffering behind nginx
      });
      res.flushHeaders();

      const send = (event: string, data: unknown) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      // Ask the browser to reconnect after 3 s if the connection drops
      res.write('retry: 3000\n\n');
      send('colis', { colis: toPublicColis(colis) });

      const unsubscribe = subscribeToColis(colis.noColis, (event) => {
        if (event.type === 'updated') send('colis', { colis: toPublicColis(event.colis) });
        else send('deleted', { noColis: event.noColis });
      });

      // Comment line every 25 s keeps proxies from closing an idle connection
      const heartbeat = setInterval(() => res.write(': ping\n\n'), 25_000);

      req.on('close', () => {
        clearInterval(heartbeat);
        unsubscribe();
      });
    } catch (error: any) {
      console.error('Track Colis Live Error:', error);
      if (!res.headersSent) res.status(500).json({ message: 'Internal server error' });
      else res.end();
    }
  }

  // Method aliases
  static create = ColisController.createColis;
  static getAll = ColisController.getAllColis;
  static getById = ColisController.getColisById;
  static track = ColisController.trackColis;
  static update = ColisController.updateColis;
  static bulkUpdateStatus = ColisController.updateStatusBulk;
  static delete = ColisController.deleteColis;
  static deleteBulk = ColisController.deleteColisBulk;
  static deleteAll = ColisController.deleteAllColis;
}
