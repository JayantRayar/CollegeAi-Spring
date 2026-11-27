-- ============================================================================
-- V5__seed_bmsce_campus_map.sql
-- Seed verified BMSCE Basavanagudi campus locations, map nodes and walkways
-- ============================================================================

-- 1. Insert verified BMSCE Campus Locations
INSERT INTO campus_locations (id, name, category, description, latitude, longitude, building, floor, created_at)
VALUES
(1, 'Main Entrance (Gate 1)', 'Entrances & Parking', 'Primary ceremonial pedestrian entrance on Bull Temple Road with security checkpoint.', 12.94240, 77.56610, 'Gate 1', 0, NOW()),
(2, 'Gate 2 (Vehicular & Parking Gate)', 'Entrances & Parking', 'Vehicular entry gate on Bull Temple Road with faculty and visitor parking zones.', 12.94260, 77.56520, 'Gate 2', 0, NOW()),
(3, 'Main Administrative & Heritage Block', 'Administrative', 'Historic stone heritage building. Houses Principal Office, Registrar, Accounts, Examination Section & Boardroom.', 12.94210, 77.56580, 'Admin Block', 3, NOW()),
(4, 'The Quadrangle', 'Facilities', 'Iconic central open-air amphitheatre connecting academic wings; hub for cultural fests (Utsav).', 12.94175, 77.56560, 'Central Quad', 0, NOW()),
(5, 'Platinum Jubilee Academic Block (PJ Block)', 'Academics', 'Multi-storey modern tech block housing CSE, ISE, AIML, Dean offices, and high-performance computing labs.', 12.94230, 77.56470, 'PJ Block', 6, NOW()),
(6, 'B.S. Narayan Block (BSN Block)', 'Academics', 'Electronics block housing ECE, EEE, Medical Electronics, and Telecommunication Engineering.', 12.94180, 77.56410, 'BSN Block', 5, NOW()),
(7, 'Mechanical & IEM Engineering Block', 'Academics', 'Mechanical Engineering, IEM, machine workshops, robotics labs, and CAD/CAM fabrication centers.', 12.94120, 77.56440, 'Mechanical Block', 4, NOW()),
(8, 'BMS College of Architecture (BMSCA Studios)', 'Academics', 'Architecture design studios, exhibition gallery, drafting halls, and urban planning resource labs.', 12.94090, 77.56400, 'BMSCA Block', 4, NOW()),
(9, 'Post-Graduate & Research Block (PG Block / MBA & MCA)', 'Academics', '8-storey facility housing Department of Management Studies (MBA), Computer Applications (MCA), and research labs.', 12.94060, 77.56480, 'PG Block', 8, NOW()),
(10, 'Dr. P.S. Ramanujam Memorial Central Library', 'Library', 'Multi-level library with extensive digital repositories, journal archives, quiet reading halls, and IEEE resource access.', 12.94170, 77.56640, 'Central Library', 4, NOW()),
(11, 'Radhakrishnan Auditorium', 'Facilities', 'Air-conditioned 1,200+ capacity auditorium for technical conventions, convocations, and Phase Shift events.', 12.94135, 77.56645, 'Auditorium Block', 2, NOW()),
(12, 'Campus Health Care Centre & Dispensary', 'Health & Services', 'On-campus primary health dispensary, qualified physicians, emergency aid, and 24x7 ambulance access.', 12.94150, 77.56680, 'Health Centre', 1, NOW()),
(13, 'Student Central Canteen & Food Court', 'Dining', 'Multi-vendor student cafeteria, South Indian refreshments, juice counter, and outdoor seating patio.', 12.94130, 77.56560, 'Food Court', 1, NOW()),
(14, 'Indoor Sports Stadium & Gymnasium', 'Sports', 'Indoor wooden badminton courts, table tennis arena, student gym, and chess/carrom recreational rooms.', 12.94080, 77.56580, 'Sports Complex', 2, NOW()),
(15, 'Main Campus Sports Ground', 'Sports', 'Full-sized outdoor turf ground for inter-collegiate cricket, football field, and athletics track.', 12.94020, 77.56560, 'Athletic Ground', 0, NOW()),
(16, 'BMSET Boys Hostel Complex', 'Hostels', 'Residential units 1, 2, 3 with high-speed Wi-Fi, study halls, mess dining, and recreation lounge.', 12.94050, 77.56660, 'Boys Hostel', 5, NOW()),
(17, 'International Centre & Girls Hostel', 'Hostels', 'Dedicated girls residential block, international student wing, biometric security checkpoint, and dining hall.', 12.94100, 77.56700, 'Girls Hostel', 6, NOW()),
(18, 'Gate 3 (South Campus Exit)', 'Entrances & Parking', 'South perimeter gate providing direct access to athletic grounds and hostel access road.', 12.93980, 77.56590, 'Gate 3', 0, NOW())
ON CONFLICT (id) DO NOTHING;

-- 2. Insert Map Nodes corresponding to each location
INSERT INTO map_nodes (id, name, node_type, x_coordinate, y_coordinate, floor, campus_location_id)
VALUES
(1, 'Gate 1 Node', 'ENTRANCE', 180.0, 70.0, 0, 1),
(2, 'Gate 2 Node', 'ENTRANCE', 380.0, 70.0, 0, 2),
(3, 'Admin Block Node', 'BUILDING', 260.0, 130.0, 0, 3),
(4, 'Quadrangle Node', 'LANDMARK', 370.0, 210.0, 0, 4),
(5, 'PJ Block Node', 'BUILDING', 500.0, 120.0, 0, 5),
(6, 'BSN Block Node', 'BUILDING', 620.0, 170.0, 0, 6),
(7, 'Mechanical Block Node', 'BUILDING', 580.0, 280.0, 0, 7),
(8, 'BMSCA Block Node', 'BUILDING', 690.0, 290.0, 0, 8),
(9, 'PG Block Node', 'BUILDING', 530.0, 390.0, 0, 9),
(10, 'Central Library Node', 'BUILDING', 210.0, 230.0, 0, 10),
(11, 'Auditorium Node', 'BUILDING', 200.0, 320.0, 0, 11),
(12, 'Health Centre Node', 'FACILITY', 120.0, 280.0, 0, 12),
(13, 'Central Canteen Node', 'FACILITY', 370.0, 330.0, 0, 13),
(14, 'Indoor Stadium Node', 'FACILITY', 370.0, 440.0, 0, 14),
(15, 'Sports Ground Node', 'LANDMARK', 370.0, 530.0, 0, 15),
(16, 'Boys Hostel Node', 'BUILDING', 210.0, 460.0, 0, 16),
(17, 'Girls Hostel Node', 'BUILDING', 110.0, 420.0, 0, 17),
(18, 'Gate 3 Node', 'ENTRANCE', 230.0, 550.0, 0, 18)
ON CONFLICT (id) DO NOTHING;

-- 3. Insert Walkway Interconnections (Distances in meters)
INSERT INTO map_paths (id, start_node_id, end_node_id, distance_meters, bidirectional)
VALUES
(1, 1, 3, 65.0, true),
(2, 1, 10, 75.0, true),
(3, 2, 3, 80.0, true),
(4, 2, 5, 70.0, true),
(5, 3, 4, 45.0, true),
(6, 3, 5, 60.0, true),
(7, 4, 5, 50.0, true),
(8, 5, 6, 65.0, true),
(9, 6, 7, 55.0, true),
(10, 7, 8, 40.0, true),
(11, 7, 9, 60.0, true),
(12, 8, 9, 70.0, true),
(13, 4, 10, 55.0, true),
(14, 10, 11, 45.0, true),
(15, 10, 12, 50.0, true),
(16, 4, 13, 55.0, true),
(17, 13, 7, 65.0, true),
(18, 13, 9, 75.0, true),
(19, 13, 14, 55.0, true),
(20, 11, 13, 60.0, true),
(21, 11, 16, 75.0, true),
(22, 12, 17, 70.0, true),
(23, 14, 9, 70.0, true),
(24, 14, 15, 50.0, true),
(25, 14, 16, 65.0, true),
(26, 16, 17, 60.0, true),
(27, 15, 18, 45.0, true),
(28, 16, 18, 60.0, true)
ON CONFLICT (id) DO NOTHING;
