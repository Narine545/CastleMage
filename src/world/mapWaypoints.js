import { LOGGIA_VIEW } from './castle/loggiaPlan.js';
// Authored standing points, not room centroids (which can be inside walls,
// furniture, water or a lift shaft). X/Z in world metres, yaw in radians.
export const MAP_WAYPOINTS = {
  nave:[-.25,-4.95,0], corridor:[0,-12.2,-Math.PI/2],
  conservatory:[0,-18.4,Math.PI], scriptorium:[-9.5,6.8,-2.4],
  'cloister-walk':[-15.4,-17.7,Math.PI],
  'west-landing':[-23,-12.2,-Math.PI/2], 'great-hall':[-34.5,-12.2,-Math.PI/2],
  loggia:LOGGIA_VIEW, viaduct:[17.8,-12.2,Math.PI/2], observatory:[36,-12.2,Math.PI/2],
  'castellan-crypt':[-46.16,21.5,0], 'necro-court':[27.3,-31.1,Math.PI],
  'necro-vault-1':[10.8,-43.15,Math.PI],
  'machine-tunnel':[-45.48,-26.8,Math.PI], 'machine-room':[-50.85,-54.15,-Math.PI/2],
  'service-3':[-34.38,-61.84,Math.PI,'service'], 'grotto-landing':[-7.28,-59.74,Math.PI/2,'service'],
  grotto:[4.80,-61.12,Math.PI/2,'grotto'], 'lake-platform':[16.65,-59.92,Math.PI/2,'grotto'],
};
