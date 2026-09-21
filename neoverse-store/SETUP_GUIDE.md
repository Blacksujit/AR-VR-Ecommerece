# NeoVerse Store Setup Guide

## Environment Configuration

### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api

NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=

NEXT_PUBLIC_GOOGLE_MAPS_KEY=
```

### Backend (backend/.env)
```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000
MONGODB_URI=mongodb://127.0.0.1:27017/neoverse

FIREBASE_SERVICE_ACCOUNT_KEY=

STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

ANTHROPIC_API_KEY=
ANTHROPIC_AUTH_TOKEN=
ANTHROPIC_MODEL=claude-opus-5
OPENAI_API_KEY=
GEMINI_API_KEY=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
RESEND_API_KEY=
RESEND_FROM_EMAIL=

ADMIN_EMAIL=
```

## Critical Setup Steps

### 1. Firebase Configuration
- Create Firebase project at https://console.firebase.google.com/
- Enable Authentication providers (Email/Password, Google, GitHub)
- Get Firebase configuration for frontend
- Generate service account key for backend
- Enable Firestore and Storage if needed

### 2. MongoDB Configuration
- Ensure MongoDB is running (local or Atlas)
- Update MONGODB_URI in backend/.env
- Run database seeding: `cd backend && node seeder.js`

### 3. Stripe Configuration
- Create Stripe account at https://dashboard.stripe.com/
- Get API keys (test and live)
- Configure webhook endpoint
- Update STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET

### 4. Environment-Specific Setup

#### Development
- Use localhost:3000 for frontend
- Use localhost:5000 for backend
- Enable debug logging
- Use test Stripe keys

#### Production
- Deploy frontend to Vercel
- Deploy backend to Render/Heroku
- Use production Stripe keys
- Enable security headers
- Configure CORS properly
- Set up monitoring and logging

## Deployment Checklist

### Frontend (Vercel)
- [ ] Set NEXT_PUBLIC_API_URL to deployed backend URL
- [ ] Configure Firebase project settings
- [ ] Enable environment variables in Vercel
- [ ] Set up custom domain
- [ ] Configure analytics if needed

### Backend (Render)
- [ ] Set FRONTEND_URL to deployed frontend URL
- [ ] Configure MongoDB Atlas connection
- [ ] Set up all API keys and secrets
- [ ] Configure Redis if using caching
- [ ] Set up health checks
- [ ] Configure auto-scaling

### Security Checklist
- [ ] Firebase authentication enabled and tested
- [ ] CORS configured for production domains only
- [ ] Security headers enabled
- [ ] API keys stored as environment variables
- [ ] Rate limiting configured
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention
- [ ] XSS protection enabled
- [ ] CSRF protection for state-changing operations

## Common Issues

### Port Already in Use
```bash
# Find process using port 5000
netstat -ano | findstr :5000

# Kill the process
taskkill /PID <pid> /F
```

### Database Connection Issues
- Verify MongoDB is running
- Check MONGODB_URI in backend/.env
- Ensure MongoDB allows connections from your IP
- Check firewall settings

### Firebase Authentication Issues
- Verify API keys are correct
- Check Firebase Console for enabled providers
- Ensure frontend configuration matches Firebase project
- Check browser console for Firebase errors

### Build Errors
- Clear Next.js cache: `rm -rf .next`
- Clear node_modules and reinstall
- Check for conflicting middleware files
- Verify TypeScript types are correct

## Monitoring & Logging

### Backend Health Check
```bash
curl http://localhost:5000/api/health
```

### Frontend Build Check
```bash
npm run build
npm run start
```

### Error Monitoring
- Set up error tracking (Sentry, LogRocket, etc.)
- Monitor API response times
- Track authentication failures
- Monitor payment failures
- Set up database query monitoring