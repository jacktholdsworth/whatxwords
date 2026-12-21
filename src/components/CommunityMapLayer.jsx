import React, { useEffect, useState } from 'react';
import { AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase.js';

/**
 * Lazy-loaded overlay plotting top community Hall of Funny Spots entries on Google Maps.
 * Strictly gates Firestore listeners inside onAuthStateChanged.
 */
export default function CommunityMapLayer({ onSelectSpot, onAuthNeeded }) {
  const [spots, setSpots] = useState([]);

  useEffect(() => {
    let unsubSpots = null;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubSpots?.();
      unsubSpots = null;
      if (!user) {
        setSpots([]);
        onAuthNeeded?.();
        return;
      }
      const q = query(collection(db, 'funnySpots'), orderBy('upvoteCount', 'desc'), limit(40));
      unsubSpots = onSnapshot(
        q,
        (snap) => {
          setSpots(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'funnySpots');
          } catch {
            // structured error logged
          }
        }
      );
    });
    return () => {
      unsubAuth();
      unsubSpots?.();
    };
  }, [onAuthNeeded]);

  return (
    <>
      {spots.map((spot) => (
        <AdvancedMarker
          key={spot.id}
          position={{ lat: spot.lat, lng: spot.lng }}
          title={`${spot.label}: ${spot.words} (${spot.upvoteCount || 0} votes)`}
          onClick={() => onSelectSpot(spot)}
        >
          <Pin background="#9a3412" borderColor="#fbfaf7" glyphColor="#fbfaf7" scale={0.85} />
        </AdvancedMarker>
      ))}
    </>
  );
}
