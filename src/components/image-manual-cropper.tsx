'use client';

import React, { useState, useRef, useEffect } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Check, X, Maximize, Minimize, RectangleHorizontal, RectangleVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ImageManualCropperProps {
  imageSrc: string;
  onCropComplete: (croppedImage: string) => void;
  onCancel: () => void;
  initialAspectRatio?: 'card' | 'page';
}

export default function ImageManualCropper({ 
  imageSrc, 
  onCropComplete, 
  onCancel, 
  initialAspectRatio = 'card' 
}: ImageManualCropperProps) {
  const [aspectRatio, setAspectRatio] = useState<'card' | 'page'>(initialAspectRatio);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  
  // Crop area state (percentages)
  const [crop, setCrop] = useState({ x: 10, y: 10, width: 80, height: 50 });
  
  useEffect(() => {
    // Adjust height based on aspect ratio when it changes
    if (aspectRatio === 'card') {
      setCrop(prev => ({ ...prev, height: prev.width / 1.6 }));
    } else {
      setCrop(prev => ({ ...prev, height: prev.width * 1.4 }));
    }
  }, [aspectRatio]);

  const handleCrop = () => {
    const image = imageRef.current;
    if (!image) return;

    const canvas = document.createElement('canvas');
    const scaleX = image.naturalWidth / 100;
    const scaleY = image.naturalHeight / 100;

    canvas.width = crop.width * scaleX;
    canvas.height = crop.height * scaleY;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(
      image,
      crop.x * scaleX,
      crop.y * scaleY,
      crop.width * scaleX,
      crop.height * scaleY,
      0,
      0,
      canvas.width,
      canvas.height
    );

    onCropComplete(canvas.toDataURL('image/webp', 0.9));
  };

  // Simple drag-to-move implementation for the crop box
  const handleDrag = (e: any, info: any) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    
    setCrop(prev => {
      let newX = prev.x + (info.delta.x / rect.width) * 100;
      let newY = prev.y + (info.delta.y / rect.height) * 100;
      
      // Boundaries
      newX = Math.max(0, Math.min(newX, 100 - prev.width));
      newY = Math.max(0, Math.min(newY, 100 - prev.height));
      
      return { ...prev, x: newX, y: newY };
    });
  };

  // Simple resize implementation
  const handleResize = (delta: number) => {
    setCrop(prev => {
      const newWidth = Math.max(20, Math.min(prev.width + delta, 100 - prev.x));
      const newHeight = aspectRatio === 'card' ? newWidth / 1.6 : newWidth * 1.4;
      
      // Ensure height doesn't overflow
      if (prev.y + newHeight > 100) return prev;
      
      return { ...prev, width: newWidth, height: newHeight };
    });
  };

  return (
    <div className="flex flex-col h-full bg-black text-white">
      <div className="flex items-center justify-between p-4 bg-background/10 backdrop-blur-md border-b border-white/10">
        <Button variant="ghost" size="icon" onClick={onCancel}>
          <X className="h-6 w-6" />
        </Button>
        <div className="flex gap-2">
          <Button 
            variant={aspectRatio === 'card' ? 'secondary' : 'ghost'} 
            size="sm" 
            onClick={() => setAspectRatio('card')}
            className="flex items-center gap-2"
          >
            <RectangleHorizontal className="h-4 w-4" /> Card
          </Button>
          <Button 
            variant={aspectRatio === 'page' ? 'secondary' : 'ghost'} 
            size="sm" 
            onClick={() => setAspectRatio('page')}
            className="flex items-center gap-2"
          >
            <RectangleVertical className="h-4 w-4" /> Page
          </Button>
        </div>
        <Button onClick={handleCrop} size="sm" className="bg-primary hover:bg-primary/90">
          <Check className="mr-2 h-4 w-4" /> Done
        </Button>
      </div>

      <div className="flex-1 relative overflow-hidden bg-slate-900 flex items-center justify-center p-4">
        <div ref={containerRef} className="relative max-w-full max-h-full aspect-auto">
          <img 
            ref={imageRef}
            src={imageSrc} 
            alt="To crop" 
            className="max-w-full max-h-[70vh] object-contain opacity-50"
          />
          
          {/* The actual crop area */}
          <motion.div 
            drag
            dragMomentum={false}
            onDrag={handleDrag}
            style={{
              position: 'absolute',
              top: `${crop.y}%`,
              left: `${crop.x}%`,
              width: `${crop.width}%`,
              height: `${crop.height}%`,
              border: '2px solid white',
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
              cursor: 'move',
              zIndex: 10
            }}
          >
            {/* Visual crop lines */}
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-30 pointer-events-none">
              <div className="border-r border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-r border-b border-white" />
              <div className="border-b border-white" />
              <div className="border-r border-white" />
              <div className="border-r border-white" />
              <div />
            </div>

            {/* Resize Handle - Bottom Right */}
            <div 
              className="absolute -bottom-2 -right-2 w-8 h-8 bg-white rounded-full flex items-center justify-center cursor-nwse-resize shadow-lg text-black"
              onPointerDown={(e) => {
                e.stopPropagation();
                const startX = e.clientX;
                const handleMove = (moveEvent: PointerEvent) => {
                  const delta = ((moveEvent.clientX - startX) / (containerRef.current?.offsetWidth || 1)) * 100;
                  handleResize(delta);
                };
                const handleUp = () => {
                  window.removeEventListener('pointermove', handleMove);
                  window.removeEventListener('pointerup', handleUp);
                };
                window.addEventListener('pointermove', handleMove);
                window.addEventListener('pointerup', handleUp);
              }}
            >
              <Maximize className="h-4 w-4 rotate-90" />
            </div>
          </motion.div>
        </div>
      </div>

      <div className="p-6 bg-background/5 text-center text-sm text-slate-400">
        Drag the box to move it, or use the handle in the corner to resize.
      </div>
    </div>
  );
}
