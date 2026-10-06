import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding NxtOpp Database with production-quality mock data...');

  // 1. Clean existing records in reverse dependency order
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.savedPost.deleteMany();
  await prisma.report.deleteMany();
  await prisma.updateSuggestion.deleteMany();
  await prisma.submissionReview.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.discoveryPost.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.category.deleteMany();
  await prisma.institution.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 2. Institutions
  console.log('🏫 Seeding Institutions...');
  const iitd = await prisma.institution.create({
    data: {
      name: 'Indian Institute of Technology Delhi',
      domain: 'iitd.ac.in',
      location: 'New Delhi, India',
      status: 'ACTIVE'
    }
  });

  const iitb = await prisma.institution.create({
    data: {
      name: 'Indian Institute of Technology Bombay',
      domain: 'iitb.ac.in',
      location: 'Mumbai, Maharashtra, India',
      status: 'ACTIVE'
    }
  });

  const bits = await prisma.institution.create({
    data: {
      name: 'BITS Pilani',
      domain: 'bits-pilani.ac.in',
      location: 'Pilani, Rajasthan, India',
      status: 'ACTIVE'
    }
  });

  const mit = await prisma.institution.create({
    data: {
      name: 'Massachusetts Institute of Technology',
      domain: 'mit.edu',
      location: 'Cambridge, MA, USA',
      status: 'ACTIVE'
    }
  });

  const iisc = await prisma.institution.create({
    data: {
      name: 'Indian Institute of Science Bangalore',
      domain: 'iisc.ac.in',
      location: 'Bengaluru, Karnataka, India',
      status: 'ACTIVE'
    }
  });

  // 3. Categories
  console.log('📂 Seeding Categories...');
  const catHackathon = await prisma.category.create({
    data: {
      name: 'Hackathons & Challenges',
      slug: 'hackathons',
      icon: 'code',
      description: 'Competitive coding, product sprints, and hardware hackathons worldwide'
    }
  });

  const catFellowship = await prisma.category.create({
    data: {
      name: 'Fellowships & Mentorship',
      slug: 'fellowships',
      icon: 'award',
      description: 'Prestige fellowships, mentorship programs, and academic grants'
    }
  });

  const catResearch = await prisma.category.create({
    data: {
      name: 'Research & Grants',
      slug: 'research-grants',
      icon: 'microscope',
      description: 'Undergraduate and postgraduate funded research, lab internships, and papers'
    }
  });

  const catInternship = await prisma.category.create({
    data: {
      name: 'Internships & Early Career',
      slug: 'internships',
      icon: 'briefcase',
      description: 'Verified summer internships, co-ops, and trainee roles'
    }
  });

  const catWorkshops = await prisma.category.create({
    data: {
      name: 'Workshops & Bootcamps',
      slug: 'workshops-bootcamps',
      icon: 'book-open',
      description: 'Skill-building intensives, technical masterclasses, and hands-on bootcamps'
    }
  });

  const catConferences = await prisma.category.create({
    data: {
      name: 'Conferences & Summits',
      slug: 'conferences-summits',
      icon: 'users',
      description: 'Global tech conferences, academic symposiums, and student summits'
    }
  });

  const catScholarships = await prisma.category.create({
    data: {
      name: 'Scholarships & Aid',
      slug: 'scholarships',
      icon: 'graduation-cap',
      description: 'Need-based and merit-based national and international scholarships'
    }
  });

  // 4. Users & Profiles
  console.log('👥 Seeding Users and Personas...');
  // Admin
  const admin = await prisma.user.create({
    data: {
      name: 'Platform Administrator',
      email: 'admin@nxtopp.org',
      passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      profile: {
        create: {
          degree: 'M.Tech Computer Science',
          department: 'Computer Science & Engineering',
          bio: 'Platform governance and institutional safety lead at NxtOpp.',
          skills: JSON.stringify(['Moderation', 'System Architecture', 'Governance']),
          interests: JSON.stringify(['AI Ethics', 'Academic Integrity'])
        }
      }
    }
  });

  // Ambassador 1 (IIT Delhi)
  const ambSatyam = await prisma.user.create({
    data: {
      name: 'Satyam Sharma',
      email: 'satyam.ambassador@nxtopp.org',
      passwordHash,
      role: 'AMBASSADOR',
      status: 'ACTIVE',
      profile: {
        create: {
          institutionId: iitd.id,
          degree: 'B.Tech Electrical Engineering',
          department: 'Electrical Engineering',
          academicYear: '4th Year',
          location: 'New Delhi, India',
          bio: 'IIT Delhi Campus Ambassador. Passionate about robotics, hardware hackathons, and open source opportunities.',
          skills: JSON.stringify(['ROS2', 'C++', 'Python', 'Source Verification']),
          interests: JSON.stringify(['Robotics', 'GSoC', 'Hardware Sprints'])
        }
      }
    }
  });

  // Ambassador 2 (IIT Bombay)
  const ambPriya = await prisma.user.create({
    data: {
      name: 'Priya Patel',
      email: 'priya.ambassador@nxtopp.org',
      passwordHash,
      role: 'AMBASSADOR',
      status: 'ACTIVE',
      profile: {
        create: {
          institutionId: iitb.id,
          degree: 'B.Tech Computer Science',
          department: 'Computer Science',
          academicYear: '3rd Year',
          location: 'Mumbai, India',
          bio: 'IIT Bombay Ambassador. Curating top tier Web3, AI, and international exchange programs.',
          skills: JSON.stringify(['Solidity', 'Full-Stack Web', 'Peer Review']),
          interests: JSON.stringify(['Web3', 'AI Hackathons', 'Silicon Valley Internships'])
        }
      }
    }
  });

  // Student 1
  const studentAarav = await prisma.user.create({
    data: {
      name: 'Aarav Verma',
      email: 'aarav.student@nxtopp.org',
      passwordHash,
      role: 'USER',
      status: 'ACTIVE',
      profile: {
        create: {
          institutionId: bits.id,
          degree: 'B.E. Computer Science',
          department: 'Computer Science',
          academicYear: '2nd Year',
          location: 'Pilani, Rajasthan',
          bio: 'Aspiring AI researcher and competitive coder looking for summer fellowships.',
          skills: JSON.stringify(['Python', 'PyTorch', 'TypeScript', 'React']),
          interests: JSON.stringify(['Machine Learning', 'Open Source', 'Hackathons']),
          careerInterests: JSON.stringify(['AI Engineer', 'Research Scientist'])
        }
      }
    }
  });

  // Student 2
  const studentAnanya = await prisma.user.create({
    data: {
      name: 'Ananya Gupta',
      email: 'ananya.student@nxtopp.org',
      passwordHash,
      role: 'USER',
      status: 'ACTIVE',
      profile: {
        create: {
          institutionId: iisc.id,
          degree: 'BS Research',
          department: 'Physics and Computing',
          academicYear: '3rd Year',
          location: 'Bengaluru, India',
          bio: 'Physics & Quantum Computing student exploring research grants and international summer schools.',
          skills: JSON.stringify(['Qiskit', 'Python', 'C++', 'Data Analysis']),
          interests: JSON.stringify(['Quantum Algorithms', 'CERN Programs', 'Conferences']),
          careerInterests: JSON.stringify(['Quantum Researcher', 'Computational Physicist'])
        }
      }
    }
  });

  // 5. Discovery Posts
  console.log('🚀 Seeding Discoveries and Verifications...');

  // Post 1: GSoC 2026 (Approved & Verified by Satyam)
  const gsocPost = await prisma.discoveryPost.create({
    data: {
      title: 'Google Summer of Code (GSoC) 2026 Mentorship',
      type: 'FELLOWSHIP',
      categoryId: catFellowship.id,
      description:
        'Google Summer of Code is a global, online program focused on bringing new contributors into open source software development. GSoC Contributors work with an open source organization on a 12+ week programming project under the guidance of mentors.',
      organizer: 'Google Open Source',
      sourceUrl: 'https://summerofcode.withgoogle.com',
      sourceType: 'OFFICIAL_WEBSITE',
      location: 'Global (Remote)',
      mode: 'ONLINE',
      deadline: new Date('2026-11-15T23:59:59.000Z'),
      eventDate: new Date('2026-12-01T00:00:00.000Z'),
      eligibility: 'Must be 18+ years old at registration and eligible to work in your country of residence. Open to students and beginner developers.',
      tags: JSON.stringify(['Open Source', 'Google', 'Mentorship', 'Remote', 'Stipend']),
      status: 'APPROVED',
      isFeatured: true,
      publishedAt: new Date(),
      submittedById: studentAarav.id,
      verification: {
        create: {
          ambassadorId: ambSatyam.id,
          status: 'APPROVED',
          notes: 'Source URL confirmed on summerofcode.withgoogle.com. Timeline and stipend guidelines match official 2026 announcement.',
          checklist: JSON.stringify({
            sourceVerified: true,
            deadlineAccurate: true,
            eligibilityClear: true,
            noDuplicateFound: true,
            contentLegitimate: true
          }),
          verifiedAt: new Date()
        }
      }
    }
  });

  // Post 2: Smart India Hackathon (Approved & Verified by Priya)
  const sihPost = await prisma.discoveryPost.create({
    data: {
      title: 'Smart India Hackathon (SIH) 2026 - Hardware & Software Edition',
      type: 'HACKATHON',
      categoryId: catHackathon.id,
      description:
        'Smart India Hackathon is a nationwide initiative to provide students with a platform to solve some of the pressing problems we face in our daily lives, and inculcate a culture of product innovation and a mindset of problem-solving.',
      organizer: 'Ministry of Education & AICTE',
      sourceUrl: 'https://sih.gov.in',
      sourceType: 'GOVERNMENT_PORTAL',
      location: 'Nodal Centers Across India',
      mode: 'HYBRID',
      deadline: new Date('2026-10-30T18:00:00.000Z'),
      eventDate: new Date('2026-12-15T09:00:00.000Z'),
      eligibility: 'Regular students of HEIs studying in degree/diploma courses. Teams of 6 with at least one female team member.',
      tags: JSON.stringify(['Hackathon', 'AICTE', 'GovtOfIndia', 'Innovation', 'CashPrize']),
      status: 'APPROVED',
      isFeatured: true,
      publishedAt: new Date(),
      submittedById: studentAnanya.id,
      verification: {
        create: {
          ambassadorId: ambPriya.id,
          status: 'APPROVED',
          notes: 'Verified via official AICTE circular and sih.gov.in portal. Team guidelines and SPOC requirements validated.',
          checklist: JSON.stringify({
            sourceVerified: true,
            deadlineAccurate: true,
            eligibilityClear: true,
            noDuplicateFound: true,
            contentLegitimate: true
          }),
          verifiedAt: new Date()
        }
      }
    }
  });

  // Post 3: MIT SURF (Approved & Verified by Satyam)
  const mitPost = await prisma.discoveryPost.create({
    data: {
      title: 'MIT Summer Undergraduate Research Fellowship (SURF) 2026',
      type: 'RESEARCH_GRANT',
      categoryId: catResearch.id,
      description:
        'SURF is an 10-week summer research program designed to prepare undergraduate students for graduate school in engineering and applied sciences. Fellows work closely with MIT faculty and research staff with full stipend and housing covered.',
      organizer: 'Massachusetts Institute of Technology',
      sourceUrl: 'https://surf.mit.edu',
      sourceType: 'INSTITUTIONAL_PAGE',
      location: 'Cambridge, MA, USA',
      mode: 'IN_PERSON',
      deadline: new Date('2026-11-20T23:59:59.000Z'),
      eventDate: new Date('2027-06-01T09:00:00.000Z'),
      eligibility: 'Currently enrolled undergraduate students in sophomore or junior year. Strong GPA in STEM disciplines.',
      tags: JSON.stringify(['MIT', 'Research', 'Stipend', 'Undergrad', 'USA']),
      status: 'APPROVED',
      isFeatured: false,
      publishedAt: new Date(),
      submittedById: studentAarav.id,
      verification: {
        create: {
          ambassadorId: ambSatyam.id,
          status: 'APPROVED',
          notes: 'Verified against MIT Department of Mechanical & EECS summer programs page.',
          checklist: JSON.stringify({
            sourceVerified: true,
            deadlineAccurate: true,
            eligibilityClear: true,
            noDuplicateFound: true,
            contentLegitimate: true
          }),
          verifiedAt: new Date()
        }
      }
    }
  });

  // Post 4: ETHIndia 2026 (Approved & Verified by Priya)
  const ethPost = await prisma.discoveryPost.create({
    data: {
      title: 'ETHIndia 2026 - Asia Largest Ethereum Hackathon',
      type: 'HACKATHON',
      categoryId: catHackathon.id,
      description:
        'ETHIndia is Asia biggest Web3 hackathon gathering 2,000+ builders, creators, and leaders from around the globe to build the decentralized future over 36 hours in Bengaluru.',
      organizer: 'Devfolio & ETHGlobal',
      sourceUrl: 'https://ethindia.co',
      sourceType: 'OFFICIAL_WEBSITE',
      location: 'KTPO Bengaluru, Karnataka',
      mode: 'IN_PERSON',
      deadline: new Date('2026-11-05T23:59:59.000Z'),
      eventDate: new Date('2026-12-04T17:00:00.000Z'),
      eligibility: 'Open to all developers, designers, and web3 enthusiasts globally. Free participation with travel grants available.',
      tags: JSON.stringify(['Web3', 'Ethereum', 'Devfolio', 'Bengaluru', 'Hackathon']),
      status: 'APPROVED',
      isFeatured: true,
      publishedAt: new Date(),
      submittedById: studentAnanya.id,
      verification: {
        create: {
          ambassadorId: ambPriya.id,
          status: 'APPROVED',
          notes: 'Devfolio official link verified. Verified free entry and official travel grant application criteria.',
          checklist: JSON.stringify({
            sourceVerified: true,
            deadlineAccurate: true,
            eligibilityClear: true,
            noDuplicateFound: true,
            contentLegitimate: true
          }),
          verifiedAt: new Date()
        }
      }
    }
  });

  // Post 5: ACM CODS-COMAD 2026 (Approved & Verified by Satyam)
  await prisma.discoveryPost.create({
    data: {
      title: 'ACM India CODS-COMAD 2026 Young Researchers Symposium',
      type: 'CONFERENCE',
      categoryId: catConferences.id,
      description:
        'The Young Researchers Symposium at ACM CODS-COMAD provides a forum for students and early career scholars to present ongoing research in Data Science, Machine Learning, and Database systems to an international expert committee.',
      organizer: 'ACM India & IIT Bombay',
      sourceUrl: 'https://cods-comad.in/2026/yrs',
      sourceType: 'CONFERENCE_PORTAL',
      location: 'IIT Bombay, Mumbai & Hybrid',
      mode: 'HYBRID',
      deadline: new Date('2026-10-25T23:59:59.000Z'),
      eventDate: new Date('2027-01-08T09:00:00.000Z'),
      eligibility: 'Undergraduate, Masters, and PhD students in Computer Science, Statistics, and AI.',
      tags: JSON.stringify(['ACM', 'DataScience', 'AI', 'Conference', 'Symposium']),
      status: 'APPROVED',
      isFeatured: false,
      publishedAt: new Date(),
      submittedById: studentAarav.id,
      verification: {
        create: {
          ambassadorId: ambSatyam.id,
          status: 'APPROVED',
          notes: 'Verified via ACM India conference announcements and call-for-papers page.',
          checklist: JSON.stringify({
            sourceVerified: true,
            deadlineAccurate: true,
            eligibilityClear: true,
            noDuplicateFound: true,
            contentLegitimate: true
          }),
          verifiedAt: new Date()
        }
      }
    }
  });

  // Post 6: CERN Summer Student Programme (PENDING_REVIEW - In Queue for Satyam/Priya)
  const cernPost = await prisma.discoveryPost.create({
    data: {
      title: 'CERN Summer Student Programme in High Energy Physics & Computing',
      type: 'INTERNSHIP',
      categoryId: catInternship.id,
      description:
        'Spend 8 to 13 weeks in Geneva working on advanced multidisciplinary experiments at the Large Hadron Collider. Includes comprehensive lecture series by world-renowned physicists and computing specialists.',
      organizer: 'European Organization for Nuclear Research (CERN)',
      sourceUrl: 'https://careers.cern/summer-student-programme',
      sourceType: 'OFFICIAL_WEBSITE',
      location: 'Geneva, Switzerland',
      mode: 'IN_PERSON',
      deadline: new Date('2026-11-28T23:59:59.000Z'),
      eventDate: new Date('2027-06-15T09:00:00.000Z'),
      eligibility: 'Enrolled in a Bachelor or Master degree in physics, computing, or engineering with at least 3 years completed.',
      tags: JSON.stringify(['CERN', 'Physics', 'Computing', 'Geneva', 'FullyFunded']),
      status: 'PENDING_REVIEW',
      isFeatured: false,
      submittedById: studentAnanya.id
    }
  });

  // Post 7: Quantum Hardware Sprint (PENDING_REVIEW - In Queue)
  await prisma.discoveryPost.create({
    data: {
      title: 'Open Source Quantum Circuit Optimization Sprint 2026',
      type: 'WORKSHOP',
      categoryId: catWorkshops.id,
      description:
        'A two-week collaborative virtual sprint to implement quantum compiler passes and fault-tolerant transpilation techniques using open source toolchains.',
      organizer: 'Unitary Fund & QIR Alliance',
      sourceUrl: 'https://unitary.fund/events/sprint-2026',
      sourceType: 'OFFICIAL_WEBSITE',
      location: 'Global (Remote)',
      mode: 'ONLINE',
      deadline: new Date('2026-11-12T23:59:59.000Z'),
      eventDate: new Date('2026-11-20T14:00:00.000Z'),
      eligibility: 'Open to all developers and researchers familiar with Python and Quantum Gates.',
      tags: JSON.stringify(['Quantum', 'OpenSource', 'UnitaryFund', 'Workshop']),
      status: 'PENDING_REVIEW',
      isFeatured: false,
      submittedById: studentAarav.id
    }
  });

  // Post 8: Suspicious / Incomplete Post (CHANGES_REQUESTED)
  const changesPost = await prisma.discoveryPost.create({
    data: {
      title: 'National Cyber Shield Challenge 2026',
      type: 'COMPETITION',
      categoryId: catHackathon.id,
      description: 'National collegiate CTF challenge with cash pool of 10 Lakhs INR.',
      organizer: 'CyberShield Org',
      sourceUrl: 'https://t.me/cybershield_challenge',
      sourceType: 'SOCIAL_MEDIA',
      location: 'Online',
      mode: 'ONLINE',
      deadline: new Date('2026-11-01T23:59:59.000Z'),
      eligibility: 'Indian college students.',
      tags: JSON.stringify(['CyberSecurity', 'CTF']),
      status: 'CHANGES_REQUESTED',
      submittedById: studentAarav.id,
      reviews: {
        create: {
          reviewerId: ambSatyam.id,
          action: 'REQUEST_CHANGES',
          comments: 'Telegram group links cannot be accepted as official primary source URLs. Please link the official university/organization domain hosting the CTF rules and registration.'
        }
      }
    }
  });

  // 6. Saved Posts
  console.log('📌 Seeding Saved Bookmarks...');
  await prisma.savedPost.create({
    data: {
      userId: studentAarav.id,
      postId: gsocPost.id
    }
  });

  await prisma.savedPost.create({
    data: {
      userId: studentAarav.id,
      postId: ethPost.id
    }
  });

  await prisma.savedPost.create({
    data: {
      userId: studentAnanya.id,
      postId: sihPost.id
    }
  });

  // 7. Update Suggestion & Report
  console.log('📝 Seeding Community Update Requests and Reports...');
  await prisma.updateSuggestion.create({
    data: {
      postId: sihPost.id,
      submittedById: studentAarav.id,
      type: 'DEADLINE_CHANGED',
      description: 'AICTE extended team idea submission deadline to Nov 10.',
      proposedChanges: JSON.stringify({ deadline: '2026-11-10T23:59:59.000Z' }),
      status: 'PENDING'
    }
  });

  await prisma.report.create({
    data: {
      postId: gsocPost.id,
      reportedById: studentAnanya.id,
      reason: 'INCORRECT_INFO',
      description: 'The FAQ section notes changed stipend tiers for specific regions in 2026.',
      status: 'PENDING'
    }
  });

  // 8. Notifications
  console.log('🔔 Seeding Notifications...');
  await prisma.notification.create({
    data: {
      userId: studentAarav.id,
      type: 'SUBMISSION_APPROVED',
      title: 'Discovery Approved & Published! 🌟',
      message: 'Your submission "Google Summer of Code (GSoC) 2026 Mentorship" has been verified and is now live on the public feed.',
      link: `/discoveries/${gsocPost.id}`
    }
  });

  await prisma.notification.create({
    data: {
      userId: studentAarav.id,
      type: 'SUBMISSION_CHANGES_REQUESTED',
      title: 'Changes Requested on Your Submission',
      message: 'Ambassador Satyam Sharma requested updates for "National Cyber Shield Challenge 2026": Please provide official primary domain URL.',
      link: `/contributions`
    }
  });

  // 9. Audit Logs
  console.log('📜 Seeding Append-Only Audit Logs...');
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: 'SYSTEM_INITIALIZED',
      entityType: 'System',
      entityId: 'global',
      metadata: JSON.stringify({ event: 'Platform MVP bootstrap and initialization' })
    }
  });

  await prisma.auditLog.create({
    data: {
      actorId: ambSatyam.id,
      action: 'AMBASSADOR_APPROVED_POST',
      entityType: 'DiscoveryPost',
      entityId: gsocPost.id,
      metadata: JSON.stringify({ postTitle: gsocPost.title, ambassador: 'Satyam Sharma' })
    }
  });

  await prisma.auditLog.create({
    data: {
      actorId: ambPriya.id,
      action: 'AMBASSADOR_APPROVED_POST',
      entityType: 'DiscoveryPost',
      entityId: sihPost.id,
      metadata: JSON.stringify({ postTitle: sihPost.title, ambassador: 'Priya Patel' })
    }
  });

  console.log('✨ Seed complete! Sample User Logins:');
  console.log('   Admin:      admin@nxtopp.org            / Password123!');
  console.log('   Ambassador: satyam.ambassador@nxtopp.org / Password123!');
  console.log('   Ambassador: priya.ambassador@nxtopp.org  / Password123!');
  console.log('   Student:    aarav.student@nxtopp.org     / Password123!');
  console.log('   Student:    ananya.student@nxtopp.org    / Password123!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

