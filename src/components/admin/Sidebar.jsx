import { NavLink } from "react-router-dom";
import { FaTrophy } from "react-icons/fa";
import {BsPerson, BsPeople} from "react-icons/bs"
import { MdOutlineSpaceDashboard, MdCancel, MdOutlineCreateNewFolder, MdLogout, MdEmail, } from "react-icons/md";
import { PiBooksDuotone, PiCoins } from "react-icons/pi";
// import logo from "/assets/logo.png";
import { useAuth } from "../../context/AuthContext";


function Sidebar({openSidebarToggle, OpenSidebar}) {
	const { logout } = useAuth();

	const handleLogout = () => {
    logout(); // this will clear auth, remove token, and redirect to /login
  };

	const linkClasses = ({ isActive }) =>
    `flex items-center gap-1 px-4 py-5 text-lg transition-colors ${
      isActive
        ? "text-gold font-semibold bg-[#1e1e2f] border-l-4 border-gold" // active style
        : "text-gray-300 hover:text-gold"
    }`;

  return (
	<aside id="sidebar" className={openSidebarToggle ? "sidebar-responsive" : ""}>
		<div className="sidebar-title flex justify-between md:justify-center">
			<div className="flex items-center">
				<img src="https://novel-angel.s3.sa-east-1.amazonaws.com/novelangelNewLogoCompressedNB.png" alt="Site Logo" className="h-30 w-40" />
			</div>
			<span onClick={OpenSidebar} className="text-2xl py-1 cursor-pointer text-[#9e9ea4]"><MdCancel /></span>
		</div>

		<ul className="sidebar-list">
			<li className="sidebar-list-item">
				<NavLink to="/admin" end className={linkClasses}>
					<MdOutlineSpaceDashboard className="text-2xl"/> Dashboard
				</NavLink>
			</li>
			<li className="sidebar-list-item">
				<NavLink to="/admin/create-book" className={linkClasses}>
					<MdOutlineCreateNewFolder className="text-2xl"/> Create Book
				</NavLink>
			</li>
			<li className="sidebar-list-item">
				<NavLink to="/admin/books" className={linkClasses}>
					<PiBooksDuotone className="text-2xl"/> Books
				</NavLink>
			</li>
			<li className="sidebar-list-item">
				<NavLink to="/admin/profile" className={linkClasses}>
					<BsPerson className="text-2xl"/> Profile
				</NavLink>
			</li>

			{/* <li className="sidebar-list-item">
				<NavLink to="" className={linkClasses}>
					<BsListCheck className=""/> Inventory
				</NavLink>
			</li>
			<li className="sidebar-list-item">
				<NavLink to="" className={linkClasses}>
					<BsMenuButtonWideFill className="icon"/> Report
				</NavLink>
			</li> */}

			<li className="sidebar-list-item">
				<NavLink to="/admin/rewards" className={linkClasses}>
					<FaTrophy className="text-xl" /> Rewards & KPIs
				</NavLink>
			</li>
			
			<li className="sidebar-list-item">
				<NavLink to="/admin/customers" className={linkClasses}>
					<BsPeople className="text-2xl" /> Customers
				</NavLink>
			</li>

			<li className="sidebar-list-item">
				<NavLink to="/admin/send-email" className={linkClasses}>
					<MdEmail className="text-2xl" /> Send Email
				</NavLink>
			</li>

			<li className="hidden sidebar-list-item">
				<NavLink to="/admin/buy-coins" className={linkClasses}>
					<PiCoins className="text-2xl"/> Buy Coins
				</NavLink>
			</li>

			<li
				onClick={handleLogout}
				className="hover:bg-red-500/20 px-4 py-5 text-lg cursor-pointer text-red-400 hover:text-red-600 flex items-center gap-1"
			>
          <MdLogout className="text-2xl" /> Sign Out
			</li>
		</ul>

	</aside>
  )
}

export default Sidebar

Sidebar.propTypes = false